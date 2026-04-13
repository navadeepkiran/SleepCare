import express from 'express';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();

// Initialize Prisma client
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// Dedup cache: prevents duplicate submissions from YouForm retries
const recentSubmissions = new Map();
const DEDUP_TTL_MS = 60000; // 60 seconds

/**
 * YouForm question text → internal field name mapping.
 * Keys match the exact (lowercased, normalised) YouForm question text.
 * Longer keys are listed first so the fuzzy fallback picks the most specific match.
 */
const QUESTION_MAP = {
    // ── Contact / identity ───────────────────────────────────────────────────
    // YouForm "Group" / "Contact Info" block sends an object with sub-fields
    'please fill the following':        { fields: ['firstName', 'phoneNumber'], type: 'contact' },
    'how can we get in touch':          { fields: ['email', 'phoneNumber'],     type: 'contact' },
    'what should we call you':          { fields: ['firstName', 'lastName'],    type: 'name'    },
    'what is your name':                { fields: ['firstName', 'lastName'],    type: 'name'    },

    // ── STOP-Bang (8 items, all Yes / No except gender) ──────────────────────
    // S
    'do you snore loudly':
        { field: 'sb_snore',    type: 'single' },
    // T
    'do you often feel tired, fatigued, or sleepy during the daytime':
        { field: 'sb_tired',    type: 'single' },
    // O
    'has anyone observed you stop breathing during your sleep':
        { field: 'sb_observed', type: 'single' },
    // P
    'do you have or are you being treated for high blood pressure':
        { field: 'sb_pressure', type: 'single' },
    // B
    'is your bmi greater than 35':
        { field: 'sb_bmi',      type: 'single' },
    // A
    'are you older than 50 years':
        { field: 'sb_age',      type: 'single' },
    // N
    'is your neck circumference greater than 40 cm':
        { field: 'sb_neck',     type: 'single' },
    // G
    'what is your gender':
        { field: 'sb_gender',   type: 'single' },

    // ── ISI (7 items) ────────────────────────────────────────────────────────
    // Q1 — falling asleep (must appear before any shorter "falling asleep" key)
    'please rate the severity of your difficulty falling asleep':
        { field: 'isi_falling',      type: 'single' },
    // Q2 — staying asleep
    'please rate the severity of your difficulty staying asleep':
        { field: 'isi_staying',      type: 'single' },
    // Q3 — early waking
    'please rate the severity of your problem waking up too early':
        { field: 'isi_early',        type: 'single' },
    // Q4 — satisfaction
    'how satisfied / dissatisfied are you with your current sleep pattern':
        { field: 'isi_satisfaction', type: 'single' },
    // Q5 — noticeable
    'how noticeable to others do you think your sleep problem is':
        { field: 'isi_noticeable',   type: 'single' },
    // Q6 — worried
    'how worried / distressed are you about your current sleep problem':
        { field: 'isi_worried',      type: 'single' },
    // Q7 — interfering
    'to what extent do you consider your sleep problem to interfere with your daily functioning':
        { field: 'isi_interfering',  type: 'single' },
};

/**
 * Normalize a question key:
 * - lowercase
 * - strip "Q1/3. " prefix
 * - strip "Hi ___, " prefix
 * - strip "Let's get to know you. " prefix
 * - remove trailing question marks and spaces before them
 * - collapse whitespace
 */
function normalizeQuestion(q) {
    return q
        .toLowerCase()
        .trim()
        .replace(/^q\d+\/\d+\.\s*/i, '')       // Remove "Q1/3. " prefix
        .replace(/^hi\s+___,?\s*/i, '')          // Remove "Hi ___, " prefix
        .replace(/^let's get to know you\.\s*/i, '') // Remove intro prefix
        .replace(/\s*\(q\d+\/\d+\)\s*$/i, '')   // Remove "(Q1/3)" suffix
        .replace(/\s*\(select[^)]*\)\s*$/i, '')  // Remove "(Select ...)" suffix
        .replace(/\s*\?\s*$/, '')                 // Remove trailing ?
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Normalise the raw YouForm webhook body into a flat { questionText: answer }
 * map regardless of which payload shape YouForm used.
 *
 * YouForm delivers one of two shapes:
 *   A) Array body:  [ { question, answer, ... }, ... ]
 *   B) Object body: { fields: [ { question, answer, ... } ], ...meta }
 *
 * Hidden fields (docId, clinicId) appear as regular entries whose `question`
 * value is the variable name set in the YouForm hidden-field config.
 *
 * Returns { flatMap, docId, clinicId }
 */
function normaliseYouFormBody(rawPayload) {
    let fieldsArray = null;

    if (Array.isArray(rawPayload)) {
        // Shape A — the whole body is the fields array
        fieldsArray = rawPayload;
    } else if (rawPayload && Array.isArray(rawPayload.fields)) {
        // Shape B — fields are nested under a `fields` key
        fieldsArray = rawPayload.fields;
    }

    if (!fieldsArray) {
        // Fallback: treat the body as a legacy flat { "Question": "Answer" } map
        return { flatMap: rawPayload, docId: rawPayload.docId || rawPayload.doc_id, clinicId: rawPayload.clinicId };
    }

    const flatMap = {};
    let docId = null;
    let clinicId = null;

    for (const field of fieldsArray) {
        const q = field.question ?? field.label ?? '';
        const a = field.answer ?? field.value ?? null;
        if (!q) continue;

        // Hidden fields come in as plain variable names
        const qLower = q.toLowerCase().trim();
        if (qLower === 'docid' || qLower === 'doc_id' || qLower === 'doctorid') {
            docId = a;
            continue;
        }
        if (qLower === 'clinicid' || qLower === 'clinic_id') {
            clinicId = a;
            continue;
        }

        flatMap[q] = a;
    }

    // Also honour top-level meta fields from shape B just in case
    if (!docId)   docId   = rawPayload.docId   || rawPayload.doc_id;
    if (!clinicId) clinicId = rawPayload.clinicId || rawPayload.clinic_id;

    return { flatMap, docId, clinicId };
}

/**
 * Map a normalised flat question→answer map to internal formData fields.
 */
function mapYouFormPayload(flatMap) {
    const formData = {};
    const unmapped = {};

    for (const [questionText, answer] of Object.entries(flatMap)) {
        // Skip leftover metadata keys
        if (['submissionId', 'formId', 'createdAt', 'updatedAt', 'score', 'id'].includes(questionText)) {
            continue;
        }

        const normalizedQ = normalizeQuestion(questionText);

        // Try exact match first
        let mapping = QUESTION_MAP[normalizedQ];

        // Partial / fuzzy fallback
        if (!mapping) {
            for (const [key, val] of Object.entries(QUESTION_MAP)) {
                if (normalizedQ.includes(key) || key.includes(normalizedQ)) {
                    mapping = val;
                    break;
                }
            }
        }

        if (mapping) {
            if (mapping.type === 'name' && mapping.fields) {
                if (typeof answer === 'object' && answer !== null) {
                    formData.firstName = answer.firstName || answer.first_name || '';
                    formData.lastName  = answer.lastName  || answer.last_name  || '';
                } else if (typeof answer === 'string') {
                    const parts = answer.split(' ');
                    formData.firstName = parts[0] || '';
                    formData.lastName  = parts.slice(1).join(' ') || '';
                }
                formData.name = `${formData.firstName} ${formData.lastName}`.trim();
            } else if (mapping.type === 'contact' && mapping.fields) {
                if (typeof answer === 'object' && answer !== null) {
                    // Name sub-fields (YouForm "Group" block: first_name, last_name)
                    if (answer.first_name || answer.firstName) {
                        formData.firstName = answer.first_name || answer.firstName || '';
                        formData.lastName  = answer.last_name  || answer.lastName  || '';
                        formData.name = `${formData.firstName} ${formData.lastName}`.trim();
                    }
                    // Email
                    if (answer.email) formData.email = answer.email;
                    // Phone — YouForm sends as phone_number or mobile_phone_number
                    if (answer.phone || answer.phoneNumber || answer.phone_number || answer.mobile_phone_number) {
                        formData.phoneNumber = answer.phone || answer.phoneNumber || answer.phone_number || answer.mobile_phone_number;
                    }
                }
            } else if (mapping.type === 'multi') {
                if (Array.isArray(answer)) {
                    formData[mapping.field] = answer;
                } else if (typeof answer === 'string') {
                    formData[mapping.field] = answer.split(',').map(s => s.trim()).filter(Boolean);
                } else {
                    formData[mapping.field] = [answer];
                }
            } else {
                formData[mapping.field] = answer;
            }
        } else {
            unmapped[questionText] = answer;
        }
    }

    // Map screenUsage to screenTime for backward compatibility with pdfGenerator
    if (formData.screenUsage) {
        formData.screenTime = formData.screenUsage;
    }

    return { formData, unmapped };
}

/**
 * YouForm Webhook Verification (GET)
 */
router.get('/youform', (req, res) => {
    return res.status(200).json({
        success: true,
        message: 'YouForm webhook is active'
    });
});

/**
 * YouForm Webhook Endpoint
 * POST /api/webhook/youform
 */
router.post('/youform', async (req, res) => {
    try {
        const rawPayload = req.body;
        console.log('📥 YouForm webhook received:', JSON.stringify(rawPayload, null, 2));

        // Normalise body shape and extract hidden fields (docId / clinicId)
        const { flatMap, docId, clinicId } = normaliseYouFormBody(rawPayload);

        if (!docId) {
            console.error('❌ YouForm webhook: missing docId — ensure the YouForm hidden field "docId" is configured to read from the URL parameter');
            return res.status(400).json({
                success: false,
                message: 'Missing docId — add a hidden field named "docId" in YouForm set to read from the URL parameter'
            });
        }

        // Dedup: build a fingerprint from docId + a stable answer from the flat map
        const firstAnswer = Object.values(flatMap)[0] ?? '';
        const dedupKey = `${docId}|${firstAnswer}`;

        if (recentSubmissions.has(dedupKey)) {
            console.log('⚠️ Duplicate submission ignored (dedup cache):', dedupKey);
            return res.status(200).json({
                success: true,
                message: 'Duplicate submission ignored'
            });
        }

        // Mark as seen, auto-expire after 60s
        recentSubmissions.set(dedupKey, Date.now());
        setTimeout(() => recentSubmissions.delete(dedupKey), DEDUP_TTL_MS);

        // Verify doctor exists and is approved
        const doctor = await prisma.doctor.findUnique({
            where: { id: docId },
            select: { id: true, status: true }
        });

        if (!doctor) {
            console.error('❌ YouForm webhook: doctor not found:', docId);
            return res.status(404).json({
                success: false,
                message: 'Doctor not found'
            });
        }

        if (!['approved', 'fully_approved'].includes(doctor.status)) {
            console.error('❌ YouForm webhook: doctor not approved:', docId, 'status:', doctor.status);
            return res.status(403).json({
                success: false,
                message: 'Doctor is not approved'
            });
        }

        // Verify clinic exists (if provided)
        if (clinicId) {
            const clinic = await prisma.clinic.findUnique({
                where: { id: clinicId },
                select: { id: true, doctorId: true }
            });
            if (!clinic || clinic.doctorId !== docId) {
                console.warn('⚠️ YouForm webhook: clinic not found or mismatch:', clinicId);
                // Don't reject - still process the submission but without clinicId
            }
        }

        // Map the payload to internal fields
        const { formData, unmapped } = mapYouFormPayload(flatMap);

        console.log('✅ Mapped formData:', JSON.stringify(formData, null, 2));

        if (Object.keys(unmapped).length > 0) {
            console.log('⚠️ Unmapped fields:', JSON.stringify(unmapped, null, 2));
        }

        // Extract patient identity fields
        const email = formData.email || rawPayload.email || rawPayload['Email Address'];
        const phoneNumber = formData.phoneNumber || rawPayload.phoneNumber || rawPayload['Mobile Phone Number'];
        const firstName = formData.firstName || 'Anonymous';
        const lastName = formData.lastName || 'User';

        // Find or create patient
        let patient = null;
        if (email || phoneNumber) {
            const orConditions = [];
            if (email) orConditions.push({ email });
            if (phoneNumber) orConditions.push({ phoneNumber });

            patient = await prisma.patient.findFirst({
                where: { OR: orConditions }
            });
        }

        if (!patient) {
            // Create new patient with available info
            const patientEmail = email || `youform_${Date.now()}@placeholder.com`;
            const patientPhone = phoneNumber || `youform_${Date.now()}`;

            try {
                patient = await prisma.patient.create({
                    data: {
                        firstName,
                        middleName: '',
                        lastName,
                        phoneNumber: patientPhone,
                        email: patientEmail,
                        age: 0,
                        gender: formData.gender || 'Not specified',
                        username: patientPhone,
                        password: 'temp123',
                    }
                });
            } catch (createError) {
                // Handle unique constraint violations (race condition)
                if (createError.code === 'P2002') {
                    const orConditions = [];
                    if (email) orConditions.push({ email });
                    if (phoneNumber) orConditions.push({ phoneNumber });
                    patient = await prisma.patient.findFirst({
                        where: { OR: orConditions }
                    });
                }
                if (!patient) throw createError;
            }
        }

        // Create form response
        const formResponse = await prisma.formResponse.create({
            data: {
                patientId: patient.id,
                doctorId: docId,
                clinicId: clinicId || null,
                formData: formData,
            }
        });

        console.log('✅ YouForm submission processed:', {
            responseId: formResponse.id,
            doctorId: docId,
            clinicId,
            patientId: patient.id,
        });

        return res.status(200).json({
            success: true,
            message: 'Form submission processed successfully',
            responseId: formResponse.id
        });
    } catch (error) {
        console.error('❌ YouForm webhook error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to process form submission',
            error: error.message
        });
    }
});

export default router;
