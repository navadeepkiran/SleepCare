import express from 'express';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();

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
    'please fill the following':        { fields: ['firstName', 'phoneNumber'], type: 'contact' },
    'how can we get in touch':          { fields: ['email', 'phoneNumber'],     type: 'contact' },
    'what should we call you':          { fields: ['firstName', 'lastName'],    type: 'name'    },
    'what is your name':                { fields: ['firstName', 'lastName'],    type: 'name'    },

    // ── STOP-Bang (8 items, all Yes / No except gender) ──────────────────────
    'do you snore loudly':
        { field: 'sb_snore',    type: 'single' },
    'do you often feel tired, fatigued, or sleepy during the daytime':
        { field: 'sb_tired',    type: 'single' },
    'has anyone observed you stop breathing during your sleep':
        { field: 'sb_observed', type: 'single' },
    'do you have or are you being treated for high blood pressure':
        { field: 'sb_pressure', type: 'single' },
    'is your bmi greater than 35':
        { field: 'sb_bmi',      type: 'single' },
    'are you older than 50 years':
        { field: 'sb_age',      type: 'single' },
    'is your neck circumference greater than 40 cm':
        { field: 'sb_neck',     type: 'single' },
    'what is your gender':
        { field: 'sb_gender',   type: 'single' },

    // ── ISI (7 items) ────────────────────────────────────────────────────────
    'please rate the severity of your difficulty falling asleep':
        { field: 'isi_falling',      type: 'single' },
    'please rate the severity of your difficulty staying asleep':
        { field: 'isi_staying',      type: 'single' },
    'please rate the severity of your problem waking up too early':
        { field: 'isi_early',        type: 'single' },
    'how satisfied / dissatisfied are you with your current sleep pattern':
        { field: 'isi_satisfaction', type: 'single' },
    'how noticeable to others do you think your sleep problem is':
        { field: 'isi_noticeable',   type: 'single' },
    'how worried / distressed are you about your current sleep problem':
        { field: 'isi_worried',      type: 'single' },
    'to what extent do you consider your sleep problem to interfere with your daily functioning':
        { field: 'isi_interfering',  type: 'single' },
};

function normalizePhone(phone) {
    const s = String(phone).trim();
    // Remove repeated +91 prefix e.g. "+91+919876543210" → "+919876543210"
    // or "+9191XXXXXXXXXX" (91 doubled without the +) → "+91XXXXXXXXXX"
    return s.replace(/^(\+91){2,}/, '+91').replace(/^\+91(91)(\d{10})$/, '+91$2');
}

function normalizeQuestion(q) {
    return q
        .toLowerCase()
        .trim()
        .replace(/^q\d+\/\d+\.\s*/i, '')
        .replace(/^hi\s+___,?\s*/i, '')
        .replace(/^let's get to know you\.\s*/i, '')
        .replace(/\s*\(q\d+\/\d+\)\s*$/i, '')
        .replace(/\s*\(select[^)]*\)\s*$/i, '')
        .replace(/\s*\?\s*$/, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function normaliseYouFormBody(rawPayload) {
    const payload = rawPayload && typeof rawPayload === 'object' ? rawPayload : {};

    const readMetaId = (obj, keys) => {
        if (!obj || typeof obj !== 'object') return null;
        for (const k of keys) {
            if (obj[k]) return obj[k];
        }
        return null;
    };

    let fieldsArray = null;

    if (Array.isArray(payload)) {
        fieldsArray = payload;
    } else if (Array.isArray(payload.fields)) {
        fieldsArray = payload.fields;
    }

    if (!fieldsArray) {
        const docId =
            payload.docId ||
            payload.doc_id ||
            readMetaId(payload.hiddenFields, ['docId', 'doc_id', 'doctorId']) ||
            readMetaId(payload.hidden, ['docId', 'doc_id', 'doctorId']) ||
            readMetaId(payload.metadata, ['docId', 'doc_id', 'doctorId']);

        const clinicId =
            payload.clinicId ||
            payload.clinic_id ||
            readMetaId(payload.hiddenFields, ['clinicId', 'clinic_id']) ||
            readMetaId(payload.hidden, ['clinicId', 'clinic_id']) ||
            readMetaId(payload.metadata, ['clinicId', 'clinic_id']);

        return { flatMap: payload, docId, clinicId };
    }

    const flatMap = {};
    let docId = null;
    let clinicId = null;

    for (const field of fieldsArray) {
        const q = field.question ?? field.label ?? '';
        const keyName = String(field.key ?? field.name ?? field.id ?? '').toLowerCase().trim();
        const a = field.answer ?? field.value ?? null;
        if (!q && !keyName) continue;

        if (['docid', 'doc_id', 'doctorid'].includes(keyName)) {
            docId = a;
            continue;
        }
        if (['clinicid', 'clinic_id'].includes(keyName)) {
            clinicId = a;
            continue;
        }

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

    if (!docId) {
        docId =
            payload.docId ||
            payload.doc_id ||
            readMetaId(payload.hiddenFields, ['docId', 'doc_id', 'doctorId']) ||
            readMetaId(payload.hidden, ['docId', 'doc_id', 'doctorId']) ||
            readMetaId(payload.metadata, ['docId', 'doc_id', 'doctorId']);
    }
    if (!clinicId) {
        clinicId =
            payload.clinicId ||
            payload.clinic_id ||
            readMetaId(payload.hiddenFields, ['clinicId', 'clinic_id']) ||
            readMetaId(payload.hidden, ['clinicId', 'clinic_id']) ||
            readMetaId(payload.metadata, ['clinicId', 'clinic_id']);
    }

    return { flatMap, docId, clinicId };
}

function mapYouFormPayload(flatMap) {
    const formData = {};
    const unmapped = {};

    for (const [questionText, answer] of Object.entries(flatMap)) {
        if (['submissionId', 'formId', 'createdAt', 'updatedAt', 'score', 'id'].includes(questionText)) {
            continue;
        }

        const normalizedQ = normalizeQuestion(questionText);
        let mapping = QUESTION_MAP[normalizedQ];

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
                    if (answer.first_name || answer.firstName) {
                        formData.firstName = answer.first_name || answer.firstName || '';
                        formData.lastName  = answer.last_name  || answer.lastName  || '';
                        formData.name = `${formData.firstName} ${formData.lastName}`.trim();
                    }
                    if (answer.email) formData.email = answer.email;
                    if (answer.phone || answer.phoneNumber || answer.phone_number || answer.mobile_phone_number) {
                        const rawP = answer.phone || answer.phoneNumber || answer.phone_number || answer.mobile_phone_number;
                        formData.phoneNumber = normalizePhone(String(rawP));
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

    if (formData.screenUsage) {
        formData.screenTime = formData.screenUsage;
    }

    return { formData, unmapped };
}

/**
 * YouForm Webhook Verification (GET)
 */
router.get('/youform', (req, res) => {
    return res.status(200).json({ success: true, message: 'YouForm webhook is active' });
});

/**
 * YouForm Webhook Endpoint
 * POST /api/webhook/youform
 */
router.post('/youform', async (req, res) => {
    try {
        const rawPayload = req.body;
        console.log('📥 YouForm webhook received:', JSON.stringify(rawPayload, null, 2));

        const parsed = normaliseYouFormBody(rawPayload);
        const { flatMap } = parsed;
        let { docId, clinicId } = parsed;

        const { formData, unmapped } = mapYouFormPayload(flatMap);
        console.log('✅ Mapped formData:', JSON.stringify(formData, null, 2));
        if (Object.keys(unmapped).length > 0) {
            console.log('⚠️ Unmapped fields:', JSON.stringify(unmapped, null, 2));
        }

        const email = formData.email || rawPayload.email || rawPayload['Email Address'];
        const rawPhone = formData.phoneNumber || rawPayload.phoneNumber || rawPayload['Mobile Phone Number'];
        // Normalize phone: strip duplicate +91 prefix (YouForm prepends +91 to what the user typed)
        const phoneNumber = rawPhone ? normalizePhone(rawPhone) : rawPhone;
        const firstName = formData.firstName || 'Anonymous';
        const lastName = formData.lastName || 'User';

        // If docId is missing, fall back to the most recent CoachBooking for this phone number
        if (!docId && phoneNumber) {
            const digits = phoneNumber.replace(/\D/g, '').slice(-10);
            const recentBooking = await prisma.coachBooking.findFirst({
                where: {
                    OR: [
                        { patientPhone: phoneNumber },
                        { patientPhone: digits },
                        { patientPhone: `+91${digits}` },
                    ],
                    doctorId: { not: null }
                },
                orderBy: { createdAt: 'desc' },
                select: { doctorId: true, clinicId: true }
            });
            if (recentBooking) {
                docId = recentBooking.doctorId;
                if (!clinicId) clinicId = recentBooking.clinicId;
                console.log(`ℹ️ Resolved docId from booking by phone: ${docId}`);
            }
        }

        if (!docId) {
            console.error('❌ YouForm webhook: missing docId and could not resolve from booking');
            return res.status(400).json({
                success: false,
                message: 'Missing docId — add a hidden field named "docId" in YouForm set to read from the URL parameter'
            });
        }

        const firstAnswer = Object.values(flatMap)[0] ?? '';
        const dedupKey = `${docId}|${firstAnswer}`;
        if (recentSubmissions.has(dedupKey)) {
            console.log('⚠️ Duplicate submission ignored (dedup cache):', dedupKey);
            return res.status(200).json({ success: true, message: 'Duplicate submission ignored' });
        }
        recentSubmissions.set(dedupKey, Date.now());
        setTimeout(() => recentSubmissions.delete(dedupKey), DEDUP_TTL_MS);

        const doctor = await prisma.doctor.findUnique({
            where: { id: docId },
            select: { id: true, status: true }
        });
        if (!doctor) {
            console.error('❌ YouForm webhook: doctor not found:', docId);
            return res.status(404).json({ success: false, message: 'Doctor not found' });
        }
        if (!['approved', 'fully_approved'].includes(doctor.status)) {
            console.error('❌ YouForm webhook: doctor not approved:', docId, 'status:', doctor.status);
            return res.status(403).json({ success: false, message: 'Doctor is not approved' });
        }

        if (clinicId) {
            const clinic = await prisma.clinic.findUnique({
                where: { id: clinicId },
                select: { id: true, doctorId: true }
            });
            if (!clinic || clinic.doctorId !== docId) {
                console.warn('⚠️ YouForm webhook: clinic not found or mismatch:', clinicId);
            }
        }

        // Match patient by phone (try both exact and alternate format), then email
        let patient = null;
        if (phoneNumber) {
            const digits = phoneNumber.replace(/\D/g, '').slice(-10);
            patient = await prisma.patient.findFirst({
                where: { OR: [
                    { phoneNumber },
                    { phoneNumber: digits },
                    { phoneNumber: `+91${digits}` },
                ]}
            });
        }
        if (!patient && email) {
            patient = await prisma.patient.findFirst({ where: { email } });
        }

        if (!patient) {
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
                if (createError.code === 'P2002') {
                    const orConditions = [];
                    if (email) orConditions.push({ email });
                    if (phoneNumber) orConditions.push({ phoneNumber });
                    patient = await prisma.patient.findFirst({ where: { OR: orConditions } });
                }
                if (!patient) throw createError;
            }
        }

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
