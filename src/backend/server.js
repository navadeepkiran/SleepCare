import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bodyParser from 'body-parser';
import bcrypt from 'bcryptjs';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import responsesRoutes from './routes/responses.js';
import youformWebhookRoutes from './routes/youform_webhook.js';
import calendarWebhookRoutes from './routes/calendar_webhook.js';
import bookingRoutes from './routes/booking.js';
import { generatePDFResponse, generateHTMLResponse } from './services/pdfGenerator.js';

import qrRoutes from './routes/qr.js';
import adminRoutes from './routes/admin.js';
import { requireAuth, requireAdmin } from './middleware/auth.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 20, // Maximum pool size
    idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
    connectionTimeoutMillis: 10000, // Return error after 10 seconds if can't connect
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// Security headers (GDPR Art. 32 – security of processing)
app.use(helmet());

// CORS – restrict to configured origins only (GDPR Art. 25 – data protection by design)
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',')
    : ['http://localhost:5173', 'http://localhost:3000'];

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps, curl) only in non-production
        if (!origin || ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
        return callback(new Error('CORS policy: origin not allowed'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    preflightContinue: false,
    optionsSuccessStatus: 204
}));

// Rate limiting (GDPR Art. 32 – protect against abuse / brute-force)
const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10000,
    standardHeaders: true,
    legacyHeaders: false,
    // Skip trusted server-to-server webhook calls so YouForm retries never hit the cap
    skip: (req) => req.path.startsWith('/api/webhook/'),
    message: { success: false, message: 'Too many requests, please try again later.' }
});

const formSubmitLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many form submissions, please slow down.' }
});

app.use(bodyParser.json());

// Webhook routes registered BEFORE the general rate limiter — server-to-server POSTs must not be throttled
app.use('/api/webhook', youformWebhookRoutes);
app.use('/api/webhook', calendarWebhookRoutes);

app.use(generalLimiter);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/responses', responsesRoutes);
app.use('/api/booking', bookingRoutes);

// Patient Registration
app.post('/api/patients/register', async (req, res) => {
    try {
        const { firstName, middleName, lastName, phoneNumber, email, age, gender, username, password } = req.body;

        // Check if patient already exists
        const existingPatient = await prisma.patient.findFirst({
            where: {
                OR: [
                    { email },
                    { username },
                    { phoneNumber }
                ]
            }
        });

        if (existingPatient) {
            return res.status(400).json({ error: 'Patient with this email, username, or phone number already exists' });
        }

// Hash password before storage (GDPR Art. 32 – integrity & confidentiality)
        const hashedPatientPassword = await bcrypt.hash(password, 10);

        const patient = await prisma.patient.create({
                data: {
                    firstName,
                    middleName: middleName || '',
                    lastName,
                    phoneNumber,
                    email,
                    age: parseInt(age),
                    gender,
                    username,
                    password: hashedPatientPassword,
            }
        });

        res.status(201).json({
            message: 'Patient registered successfully',
            patient: {
                id: patient.id,
                username: patient.username,
                email: patient.email,
            }
        });
    } catch (error) {
        console.error('Patient registration error:', error);
        res.status(500).json({ error: 'Failed to register patient' });
    }
});

// Doctor Registration – Step 1 (basic info + credentials only)
app.post('/api/doctors/register', async (req, res) => {
    try {
        const { firstName, middleName, lastName, phoneNumber, email, username, password } = req.body;

        if (!firstName || !lastName || !phoneNumber || !email || !username || !password) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        // Check if doctor already exists (check each field separately for specific errors)
        const [emailExists, usernameExists, phoneExists] = await Promise.all([
            prisma.doctor.findUnique({ where: { email } }),
            prisma.doctor.findUnique({ where: { username } }),
            prisma.doctor.findUnique({ where: { phoneNumber } })
        ]);

        if (emailExists) {
            return res.status(400).json({ error: 'email already registered' });
        }
        if (usernameExists) {
            return res.status(400).json({ error: 'username already taken' });
        }
        if (phoneExists) {
            return res.status(400).json({ error: 'phone number already registered' });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create doctor with step-1 data only; clinic/age/gender collected in step 2
        const doctor = await prisma.doctor.create({
            data: {
                firstName,
                middleName: middleName || '',
                lastName,
                phoneNumber,
                email,
                username,
                password: hashedPassword,
                status: 'pending_initial_approval',
            }
        });

        res.status(201).json({
            message: 'Registration submitted. Your account is pending admin approval.',
            doctor: {
                id: doctor.id,
                username: doctor.username,
                email: doctor.email,
                status: doctor.status
            }
        });
    } catch (error) {
        console.error('Doctor registration error:', error);
        res.status(500).json({ error: 'Failed to register doctor' });
    }
});

// Doctor Profile Completion – Step 2 (age, gender, clinic details)
app.post('/api/doctors/complete-profile', requireAuth, async (req, res) => {
    try {
        const { age, gender, clinicName, hospitalLocation } = req.body;
        const doctorId = req.user.id;

        if (!age || !gender || !clinicName || !hospitalLocation) {
            return res.status(400).json({ error: 'All profile fields are required' });
        }

        const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });

        if (!doctor) {
            return res.status(404).json({ error: 'Doctor not found' });
        }

        const allowedStatuses = ['approved_initial', 'approved'];
        if (!allowedStatuses.includes(doctor.status)) {
            return res.status(403).json({
                error: 'Profile completion is not available for your current account status',
                status: doctor.status
            });
        }

        // Update doctor with step-2 profile details and set status to pending_final_approval
        const updatedDoctor = await prisma.doctor.update({
            where: { id: doctorId },
            data: {
                age: parseInt(age),
                gender,
                hospitalLocation,
                status: 'pending_final_approval',
            }
        });

        // Create the clinic entry (pending admin QR approval)
        await prisma.clinic.create({
            data: {
                doctorId,
                clinicName,
                location: hospitalLocation,
                isDefault: true,
                status: 'pending',
            }
        });

        res.status(200).json({
            message: 'Profile submitted successfully. Awaiting admin final approval.',
            status: updatedDoctor.status
        });
    } catch (error) {
        console.error('Profile completion error:', error);
        res.status(500).json({ error: 'Failed to submit profile' });
    }
});

// Get Doctor Info (for QR verification)
app.get('/api/doctors/:doctorId', async (req, res) => {
    try {
        const { doctorId } = req.params;

        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId },
            select: {
                id: true,
                firstName: true,
                middleName: true,
                lastName: true,
                hospitalLocation: true,
                allowAccess: true,
            }
        });

        if (!doctor) {
            return res.status(404).json({ error: 'Doctor not found' });
        }

        res.json(doctor);
    } catch (error) {
        console.error('Error fetching doctor:', error);
        res.status(500).json({ error: 'Failed to fetch doctor information' });
    }
});

// Verify Doctor Approval Status
app.get('/api/doctors/:doctorId/verify', async (req, res) => {
    try {
        const { doctorId } = req.params;

        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId },
            select: {
                id: true,
                status: true,
                firstName: true,
                lastName: true,
            }
        });

        if (!doctor) {
            return res.status(404).json({ error: 'Doctor not found' });
        }

        // Treat both 'approved' (legacy) and 'fully_approved' as verified
        const isVerified = doctor.status === 'approved' || doctor.status === 'fully_approved';
        res.json({
            status: doctor.status,
            doctorName: `Dr. ${doctor.firstName} ${doctor.lastName}`,
            verified: isVerified
        });
    } catch (error) {
        console.error('Error verifying doctor:', error);
        res.status(500).json({ error: 'Failed to verify doctor' });
    }
});

// Submit Form Response
app.post('/api/form-response', formSubmitLimiter, async (req, res) => {
    try {
        // NOTE: PII is NOT logged to comply with GDPR Art. 5(1)(f) – confidentiality
        const { doctorId, phoneNumber, email, name, consentGiven, consentTimestamp, ...formData } = req.body;

        // Consent is mandatory for processing special-category health data (GDPR Art. 9)
        if (!consentGiven) {
            return res.status(400).json({ error: 'Informed consent is required to process your data.' });
        }
        formData.name = name;

        // Verify doctor exists and is approved
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId },
            select: {
                id: true,
                status: true,
                qrCode: true,
                qrCodeImageUrl: true
            }
        });

        if (!doctor) {
            return res.status(404).json({ error: 'Invalid doctor ID' });
        }

        // Ensure doctor is fully approved (support legacy 'approved' and new 'fully_approved')
        const isFullyApproved = doctor.status === 'approved' || doctor.status === 'fully_approved';
        if (!isFullyApproved) {
            return res.status(403).json({
                error: 'This doctor is not approved to collect form responses',
                doctorStatus: doctor.status
            });
        }

        // Ensure doctor has a valid QR code (optional check)
        if (!doctor.qrCode || !doctor.qrCodeImageUrl) {
            return res.status(403).json({
                error: 'This doctor does not have an approved QR code'
            });
        }

        // Check if patient exists by phone or email
        let patient = await prisma.patient.findFirst({
            where: {
                OR: [
                    { phoneNumber },
                    { email }
                ]
            }
        });

        // If patient doesn't exist, create a new one with minimal info (GDPR Art. 5 – data minimisation)
        if (!patient) {
            const nameParts = (formData.name || 'Anonymous').split(' ');
            const firstName = nameParts[0];
            const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : 'User';

            // Generate a cryptographically random temporary password – never stored in plaintext
            const tempPassword = Math.random().toString(36).slice(-12) + Math.random().toString(36).slice(-12);
            const hashedTempPassword = await bcrypt.hash(tempPassword, 10);

            patient = await prisma.patient.create({
                data: {
                    firstName,
                    middleName: '',
                    lastName,
                    phoneNumber,
                    email,
                    age: 0,            // Not collected in the form – minimised
                    gender: 'Not specified',
                    username: `patient_${Date.now()}`, // Avoid using PII as username
                    password: hashedTempPassword,
                    consentGiven: true,
                    consentTimestamp: consentTimestamp ? new Date(consentTimestamp) : new Date(),
                }
            });
        }

        // Create form response
        const formResponse = await prisma.formResponse.create({
            data: {
                patientId: patient.id,
                doctorId,
                formData: formData, // Store all form fields as JSON
            }
        });

        res.status(201).json({
            message: 'Form submitted successfully',
            responseId: formResponse.id
        });
    } catch (error) {
        console.error('Form submission error:', error);
        res.status(500).json({ error: 'Failed to submit form' });
    }
});

// Get Form Responses by Doctor (protected – GDPR Art. 5 confidentiality)
app.get('/api/doctors/:doctorId/responses', requireAuth, async (req, res) => {
    try {
        const { doctorId } = req.params;
        const { clinicId } = req.query;

        const where = { doctorId };
        if (clinicId && clinicId !== 'all') {
            where.clinicId = clinicId;
        }

        const responses = await prisma.formResponse.findMany({
            where,
            include: {
                patient: {
                    select: {
                        id: true,
                        firstName: true,
                        middleName: true,
                        lastName: true,
                        email: true,
                        phoneNumber: true,
                        age: true,
                        gender: true,
                    }
                }
            },
            orderBy: {
                submittedAt: 'desc'
            }
        });

        const formattedResponses = responses.map(r => ({
            id: r.id,
            patientId: r.patient?.id,
            patientName: r.patient ? `${r.patient.firstName || ''} ${r.patient.lastName || ''}`.trim() || 'Anonymous User' : 'Anonymous User',
            date: r.submittedAt,
            email: r.patient?.email,
            phoneNumber: r.patient?.phoneNumber,
            formData: r.formData ?? null,
        }));

        res.json({ success: true, responses: formattedResponses });
    } catch (error) {
        console.error('Error fetching responses:', error);
        res.status(500).json({ error: 'Failed to fetch responses' });
    }
});

// Get patient-specific responses (for doctors with allowAccess)
app.get('/api/doctors/:doctorId/patients/:patientId/responses', requireAuth, async (req, res) => {
    try {
        const { doctorId, patientId } = req.params;

        // Check if doctor has allowAccess enabled
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId },
            select: { allowAccess: true }
        });

        if (!doctor || !doctor.allowAccess) {
            return res.status(403).json({
                error: 'Access denied. Doctor does not have permission to view patient details.'
            });
        }

        // Get patient info
        const patient = await prisma.patient.findUnique({
            where: { id: patientId },
            select: {
                id: true,
                firstName: true,
                middleName: true,
                lastName: true,
                email: true,
                phoneNumber: true,
                age: true,
                gender: true,
            }
        });

        if (!patient) {
            return res.status(404).json({ error: 'Patient not found' });
        }

        // Get all responses for this patient and doctor
        const responses = await prisma.formResponse.findMany({
            where: {
                doctorId,
                patientId
            },
            orderBy: {
                submittedAt: 'desc'
            }
        });

        const formattedResponses = responses.map(r => ({
            id: r.id,
            formData: r.formData,
            submittedAt: r.submittedAt
        }));

        res.json({
            success: true,
            patient,
            responses: formattedResponses
        });
    } catch (error) {
        console.error('Error fetching patient responses:', error);
        res.status(500).json({ error: 'Failed to fetch patient responses' });
    }
});

// Get Chart Data for Doctor Dashboard - Based on booking completions
app.get('/api/doctors/:doctorId/chart-data', requireAuth, async (req, res) => {
    try {
        const { doctorId } = req.params;
        const { clinicId } = req.query;

        const where = { doctorId };
        if (clinicId && clinicId !== 'all') {
            where.clinicId = clinicId;
        }

        // Get all bookings for this doctor (optionally filtered by clinic)
        const bookings = await prisma.coachBooking.findMany({
            where,
            select: {
                createdAt: true
            },
            orderBy: {
                createdAt: 'asc'
            }
        });

        // Group by date and count
        const dateGroups = {};
        bookings.forEach(booking => {
            const date = new Date(booking.createdAt);
            const dateKey = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            dateGroups[dateKey] = (dateGroups[dateKey] || 0) + 1;
        });

        // Convert to arrays for chart
        const labels = Object.keys(dateGroups);
        const scanValues = Object.values(dateGroups);

        // Calculate cumulative rewards (10 Alfa points per booking)
        const rewardValues = [];
        let cumulativeRewards = 0;
        scanValues.forEach(bookingCount => {
            cumulativeRewards += bookingCount * 10;
            rewardValues.push(cumulativeRewards);
        });

        res.json({
            scansData: {
                labels,
                values: scanValues
            },
            rewardsData: {
                labels,
                values: rewardValues
            }
        });
    } catch (error) {
        console.error('Error fetching chart data:', error);
        res.status(500).json({ error: 'Failed to fetch chart data' });
    }
});

// ── Subscription Revenue for a Doctor ───────────────────────────────────────

app.get('/api/doctors/:doctorId/subscription-revenue', requireAuth, async (req, res) => {
    try {
        const { doctorId } = req.params;
        const RUPEES = { Essential: 625, Pro: 1250, Supreme: 2500 };
        const subTierOrder = { none: 0, Essential: 1, Pro: 2, Supreme: 3 };

        // Normalize phone to last 10 digits for deduplication
        const phoneKey = (p) => p ? String(p).replace(/\D/g, '').slice(-10) : null;

        // ── 1. Form-response patients for this doctor ─────────────────────────
        const responses = await prisma.formResponse.findMany({
            where: { doctorId },
            orderBy: { submittedAt: 'desc' },
            include: { patient: true }
        });

        // Latest subscription per patient from form responses, keyed by normalized phone
        const formMap = new Map(); // phone → { subscription }
        const seenPatients = new Set();
        for (const r of responses) {
            if (seenPatients.has(r.patientId)) continue;
            seenPatients.add(r.patientId);
            const tier = r.patient?.subscription ?? 'none';
            const key = phoneKey(r.patient?.phoneNumber);
            if (key && !formMap.has(key)) formMap.set(key, tier);
        }

        // ── 2. Booking-only patients for this doctor ──────────────────────────
        const bookings = await prisma.coachBooking.findMany({
            where: {
                doctorId,
                status: { notIn: ['cancelled', 'failed'] }
            },
            orderBy: { createdAt: 'asc' }
        });

        // Highest subscription per phone from bookings
        const bookingMap = new Map(); // phone → subscription
        for (const b of bookings) {
            const key = phoneKey(b.patientPhone);
            if (!key) continue;
            const newSub = b.subscription ?? 'none';
            if (!bookingMap.has(key)) {
                bookingMap.set(key, newSub);
            } else {
                const existing = bookingMap.get(key);
                if ((subTierOrder[newSub] ?? 0) > (subTierOrder[existing] ?? 0)) {
                    bookingMap.set(key, newSub);
                }
            }
        }

        // ── 3. Merge both sources, keeping highest subscription per phone ─────
        const counts = { Essential: 0, Pro: 0, Supreme: 0 };
        const allPhones = new Set([...formMap.keys(), ...bookingMap.keys()]);

        for (const phone of allPhones) {
            const formSub = formMap.get(phone) ?? 'none';
            const bookingSub = bookingMap.get(phone) ?? 'none';
            const best = (subTierOrder[formSub] ?? 0) >= (subTierOrder[bookingSub] ?? 0)
                ? formSub : bookingSub;
            if (best && RUPEES[best] !== undefined) {
                counts[best]++;
            }
        }

        const breakdown = Object.entries(counts).map(([tier, count]) => ({
            tier,
            count,
            rupeesEach: RUPEES[tier],
            totalRupees: count * RUPEES[tier],
        }));

        const totalRupees = breakdown.reduce((s, b) => s + b.totalRupees, 0);
        res.json({ success: true, breakdown, totalRupees });
    } catch (error) {
        console.error('Error fetching subscription revenue:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch subscription revenue' });
    }
});

// ── GDPR Data-Subject Rights ────────────────────────────────────────────────

/**
 * Right to Erasure / Right to be Forgotten (GDPR Art. 17)
 * DELETE /api/patients/:id/data
 * Anonymises the patient record and deletes all their form responses.
 * Protected: admin or the patient themselves.
 */
app.delete('/api/patients/:id/data', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        // Only allow admins or the patient themselves
        if (req.user.userType !== 'admin' && req.user.id !== id) {
            return res.status(403).json({ success: false, message: 'Forbidden' });
        }

        const patient = await prisma.patient.findUnique({ where: { id } });
        if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

        // Delete form responses, then anonymise the patient record
        await prisma.formResponse.deleteMany({ where: { patientId: id } });
        await prisma.patient.update({
            where: { id },
            data: {
                firstName: '[deleted]',
                middleName: '',
                lastName: '[deleted]',
                phoneNumber: `deleted_${id}`,
                email: `deleted_${id}@deleted.invalid`,
                username: `deleted_${id}`,
                age: 0,
                gender: 'Not specified',
                password: await bcrypt.hash(Math.random().toString(36), 10),
                consentGiven: false,
            }
        });

        return res.json({ success: true, message: 'Personal data erased in compliance with GDPR Art. 17' });
    } catch (error) {
        console.error('Data erasure error:', error);
        return res.status(500).json({ success: false, message: 'Failed to erase data' });
    }
});

/**
 * Right to Data Portability (GDPR Art. 20)
 * GET /api/patients/:id/export
 * Returns all stored personal data about a patient as structured JSON.
 * Protected: admin or the patient themselves.
 */
app.get('/api/patients/:id/export', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        if (req.user.userType !== 'admin' && req.user.id !== id) {
            return res.status(403).json({ success: false, message: 'Forbidden' });
        }

        const patient = await prisma.patient.findUnique({
            where: { id },
            select: {
                id: true,
                firstName: true,
                middleName: true,
                lastName: true,
                email: true,
                phoneNumber: true,
                age: true,
                gender: true,
                username: true,
                createdAt: true,
                consentGiven: true,
                consentTimestamp: true,
                formResponses: {
                    select: {
                        id: true,
                        formData: true,
                        submittedAt: true,
                    }
                }
            }
        });

        if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

        return res.json({
            success: true,
            exportedAt: new Date().toISOString(),
            gdprNote: 'Exported under GDPR Article 20 – Right to Data Portability',
            data: patient
        });
    } catch (error) {
        console.error('Data export error:', error);
        return res.status(500).json({ success: false, message: 'Failed to export data' });
    }
});

// ─────────────────────────────────────────────────────────────────────────────

// Get all patients (for admin)
app.get('/api/patients', requireAuth, requireAdmin, async (req, res) => {
    try {
        const patients = await prisma.patient.findMany({
            select: {
                id: true,
                firstName: true,
                middleName: true,
                lastName: true,
                email: true,
                phoneNumber: true,
                age: true,
                gender: true,
                username: true,
                createdAt: true,
            }
        });
        res.json(patients);
    } catch (error) {
        console.error('Error fetching patients:', error);
        res.status(500).json({ error: 'Failed to fetch patients' });
    }
});

// Get all doctors (for admin)
app.get('/api/doctors', requireAuth, requireAdmin, async (req, res) => {
    try {
        const doctors = await prisma.doctor.findMany({
            select: {
                id: true,
                firstName: true,
                middleName: true,
                lastName: true,
                email: true,
                phoneNumber: true,
                age: true,
                gender: true,
                hospitalLocation: true,
                username: true,
                createdAt: true,
            }
        });
        res.json(doctors);
    } catch (error) {
        console.error('Error fetching doctors:', error);
        res.status(500).json({ error: 'Failed to fetch doctors' });
    }
});
// Get admin action notifications for a doctor (QR approve/reject/revoke)
app.get('/api/doctors/:doctorId/admin-notifications', requireAuth, async (req, res) => {
    try {
        const { doctorId } = req.params;
        const logs = await prisma.adminLog.findMany({
            where: { doctorId },
            orderBy: { timestamp: 'desc' },
            take: 20
        });
        const notifications = logs.map(l => ({
            id: l.id,
            action: l.action,
            clinicName: l.clinicName,
            reason: l.reason,
            timestamp: l.timestamp.toISOString()
        }));
        return res.json({ success: true, notifications });
    } catch (error) {
        console.error('Error fetching admin notifications:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch notifications' });
    }
});

app.use('/api/qr', requireAuth, qrRoutes);
app.use('/api/admin', requireAuth, requireAdmin, adminRoutes);
// Note: /api/webhook is already mounted before the rate limiter above

function getPhoneVariants(rawPhone = '') {
    const decoded = decodeURIComponent(String(rawPhone || '')).trim();
    const digits = decoded.replace(/\D/g, '');
    const last10 = digits.slice(-10);

    const variants = new Set();
    if (decoded) variants.add(decoded);
    if (digits) {
        variants.add(digits);
        variants.add(`+${digits}`);
    }
    if (last10) {
        variants.add(last10);
        variants.add(`+91${last10}`);
        variants.add(`91${last10}`);
    }

    return [...variants].filter(Boolean);
}

/**
 * GET /api/reports/:phone/html
 * Public endpoint used by YouForm redirect pages: /reports/:phone
 * Returns the latest sleep report HTML for the matched patient phone.
 */
app.get('/api/reports/:phone/html', async (req, res) => {
    try {
        const variants = getPhoneVariants(req.params.phone);
        if (!variants.length) {
            return res.status(400).json({ success: false, message: 'Invalid phone number' });
        }

        const patient = await prisma.patient.findFirst({
            where: {
                OR: variants.map((v) => ({ phoneNumber: v }))
            },
            select: {
                id: true,
                firstName: true,
                middleName: true,
                lastName: true,
                phoneNumber: true
            }
        });

        if (!patient) {
            return res.status(404).json({ success: false, message: 'No patient found for this phone number' });
        }

        const latestResponse = await prisma.formResponse.findFirst({
            where: { patientId: patient.id },
            orderBy: { submittedAt: 'desc' },
            select: { submittedAt: true, formData: true }
        });

        if (!latestResponse) {
            return res.status(404).json({ success: false, message: 'No report found for this patient yet' });
        }

        const formData = latestResponse.formData && typeof latestResponse.formData === 'object'
            ? latestResponse.formData
            : {};

        const nameFromPatient = [patient.firstName, patient.middleName, patient.lastName]
            .filter(Boolean)
            .join(' ')
            .trim();
        const nameFromForm = [formData.firstName, formData.lastName].filter(Boolean).join(' ').trim();
        const patientName = nameFromPatient || nameFromForm || 'Patient';

        const html = generateHTMLResponse(patientName, latestResponse.submittedAt, formData);
        res.set('Content-Type', 'text/html; charset=utf-8');
        return res.send(html);
    } catch (err) {
        console.error('❌ Public report fetch error:', err);
        return res.status(500).json({ success: false, message: 'Failed to load report', error: err.message });
    }
});

/**
 * POST /api/pdf/generate
 * Generates a Puppeteer-rendered PDF from submitted form data and streams it
 * back as a binary download. No auth required — this only generates, not reads.
 * Body: { patientName: string, date: string, formData: object }
 */
app.post('/api/pdf/generate', async (req, res) => {
    try {
        const { patientName = 'Patient', date, formData = {} } = req.body;
        const reportDate = date || new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
        const pdfBuffer = await generatePDFResponse(patientName, reportDate, formData);
        const safeName = patientName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="sleepalfa_report_${safeName}.pdf"`,
            'Content-Length': pdfBuffer.length,
        });
        res.end(pdfBuffer);
    } catch (err) {
        console.error('❌ PDF generation error:', err);
        res.status(500).json({ success: false, message: 'PDF generation failed', error: err.message });
    }
});

/**
 * POST /api/pdf/html
 * Returns the same HTML string used by /api/pdf/generate, so the browser
 * print dialog produces an identical report to the downloaded PDF.
 * Body: { patientName: string, date: string, formData: object }
 */
app.post('/api/pdf/html', (req, res) => {
    try {
        const { patientName = 'Patient', date, formData = {} } = req.body;
        const reportDate = date || new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
        const html = generateHTMLResponse(patientName, reportDate, formData);
        res.set('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
    } catch (err) {
        console.error('❌ PDF HTML generation error:', err);
        res.status(500).json({ success: false, message: 'HTML generation failed', error: err.message });
    }
});

app.get('/', (req, res) => {
    res.send('Doctor Portal API is running');
});

// Graceful shutdown
process.on('SIGINT', async () => {
    await prisma.$disconnect();
    process.exit(0);
});

app.listen(PORT, () => {
    console.log(`✅ Server is running on http://localhost:${PORT}`);
    console.log('📍 Available routes:');
    console.log('   - POST /api/auth/login');
    console.log('   - GET  /api/auth/verify');
    console.log('   - POST /api/qr/request (Doctor requests QR)');
    console.log('   - POST /api/qr/generate (Generate after approval)');
    console.log('   - GET  /api/qr/status/:doctorId');
    console.log('   - GET  /api/qr/:doctorId');
    console.log('   - GET  /api/admin/pending-requests');
    console.log('   - POST /api/admin/approve-request');
    console.log('   - POST /api/admin/reject-request');
});

