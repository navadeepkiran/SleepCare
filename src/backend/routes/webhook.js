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
 * Keys are LOWERCASE versions of the YouForm question text (for fuzzy matching).
 * Values are the internal field names used by pdfGenerator.js.
 */
const QUESTION_MAP = {
    // Personal info
    'what should we call you': { fields: ['firstName', 'lastName'], type: 'name' },
    'how old are you': { field: 'age', type: 'single' },
    'what is your gender': { field: 'gender', type: 'single' },
    'what is your height': { field: 'height', type: 'single' },
    'what is your weight': { field: 'weight', type: 'single' },

    // Sleep quality and duration
    'how long does it typically take you to fall asleep': { field: 'fallAsleepTime', type: 'single' },
    'what is your average sleep duration on a typical night': { field: 'sleepDuration', type: 'single' },
    'how often do you wake up feeling refreshed': { field: 'wakeUpRefreshed', type: 'single' },

    // Sleep health and energy
    'do you snore': { field: 'snore', type: 'single' },
    'has anyone observed you stop breathing during sleep': { field: 'stopBreathing', type: 'single' },
    'do you often feel tired, fatigued, or sleepy during the daytime': { field: 'daytimeTiredness', type: 'single' },
    'do you consume any medication': { field: 'sleepMeds', type: 'single' },
    'supplements for sleep': { field: 'sleepMeds', type: 'single' },
    'how often do you use screens': { field: 'screenUsage', type: 'single' },
    'physical health conditions': { field: 'physicalConditions', type: 'multi' },
    'mental health conditions': { field: 'mentalConditions', type: 'multi' },

    // Sleep disruptions
    'difficulty falling asleep': { field: 'troubleFallingAsleep', type: 'single' },
    'racing thoughts at night': { field: 'racingThoughts', type: 'single' },
    'waking up too early': { field: 'wakeUpEarly', type: 'single' },
    'frequent awakenings at night': { field: 'nightAwakenings', type: 'single' },

    // Contact info
    'how can we get in touch': { fields: ['email', 'phoneNumber'], type: 'contact' },
    'which city do you reside in': { field: 'city', type: 'single' },
    'what languages are you comfortable speaking in': { field: 'languages', type: 'multi' },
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
 * Map the raw YouForm webhook payload to internal form data fields.
 * YouForm sends { "Question Text": "Answer", ... }
 */
function mapYouFormPayload(rawPayload) {
    const formData = {};
    const unmapped = {};

    for (const [questionText, answer] of Object.entries(rawPayload)) {
        // Skip hidden fields (docId, clinicId) and metadata
        if (['docId', 'clinicId', 'submissionId', 'formId', 'createdAt', 'updatedAt', 'score', 'id'].includes(questionText)) {
            continue;
        }

        const normalizedQ = normalizeQuestion(questionText);

        // Try exact match first
        let mapping = QUESTION_MAP[normalizedQ];

        // If no exact match, try partial/fuzzy match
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
                    formData.lastName = answer.lastName || answer.last_name || '';
                } else if (typeof answer === 'string') {
                    const parts = answer.split(' ');
                    formData.firstName = parts[0] || '';
                    formData.lastName = parts.slice(1).join(' ') || '';
                }
                formData.name = `${formData.firstName} ${formData.lastName}`.trim();
            } else if (mapping.type === 'contact' && mapping.fields) {
                if (typeof answer === 'object' && answer !== null) {
                    if (answer.email) formData.email = answer.email;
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

        // Extract hidden fields
        const docId = rawPayload.docId || rawPayload.doc_id || rawPayload.doctorId;
        const clinicId = rawPayload.clinicId || rawPayload.clinic_id;

        if (!docId) {
            console.error('❌ YouForm webhook: missing docId');
            return res.status(400).json({
                success: false,
                message: 'Missing docId in submission'
            });
        }

        // Dedup: build a fingerprint from docId + email/phone
        const emailRaw = rawPayload['How can we get in touch?']?.email || '';
        const phoneRaw = rawPayload['How can we get in touch?']?.phone_number || '';
        const dedupKey = `${docId}|${emailRaw}|${phoneRaw}`;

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

        if (doctor.status !== 'approved') {
            console.error('❌ YouForm webhook: doctor not approved:', docId);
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
        const { formData, unmapped } = mapYouFormPayload(rawPayload);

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
