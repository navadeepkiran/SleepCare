import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import bcrypt from 'bcryptjs';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import responsesRoutes from './routes/responses.js';
import webhookRoutes from './routes/webhook.js';

import qrRoutes from './routes/qr.js';
import adminRoutes from './routes/admin.js';
import { generatePDFResponse } from './services/pdfGenerator.js';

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

// Configure CORS to handle preflight requests - allow all localhost origins for development
app.use(cors({
    origin: true, // Allow all origins in development
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    preflightContinue: false,
    optionsSuccessStatus: 204
}));

app.use(bodyParser.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/responses', responsesRoutes);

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
                password, // Store raw password (as requested - not secure for production)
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

// Doctor Registration
app.post('/api/doctors/register', async (req, res) => {
    try {
        const { firstName, middleName, lastName, phoneNumber, email, age, gender, clinicName, hospitalLocation, username, password } = req.body;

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

        const doctor = await prisma.doctor.create({
            data: {
                firstName,
                middleName: middleName || '',
                lastName,
                phoneNumber,
                email,
                age: parseInt(age),
                gender,
                hospitalLocation,
                username,
                password: hashedPassword,
                status: 'pending', // Explicitly set to pending for admin approval
                clinics: {
                    create: {
                        clinicName,
                        location: hospitalLocation,
                        isDefault: true,
                        status: 'pending'
                    }
                }
            }
        });

        res.status(201).json({
            message: 'Doctor registered successfully. Your account is pending admin approval.',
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

        res.json({
            status: doctor.status,
            doctorName: `Dr. ${doctor.firstName} ${doctor.lastName}`,
            verified: doctor.status === 'approved'
        });
    } catch (error) {
        console.error('Error verifying doctor:', error);
        res.status(500).json({ error: 'Failed to verify doctor' });
    }
});

// Submit Form Response
app.post('/api/form-response', async (req, res) => {
    try {
        console.log('Received form data:', JSON.stringify(req.body, null, 2));
        const { doctorId, phoneNumber, email, name, ...formData } = req.body;
        // Add name back to formData if you want it stored in the JSON blob too, 
        // or keep it separate. The prompt implies using it for the report.
        // Let's store it in formData for the PDF generator to access easily if it uses formData.
        formData.name = name;

        console.log('Extracted - doctorId:', doctorId, 'phoneNumber:', phoneNumber, 'email:', email);
        console.log('Remaining formData:', JSON.stringify(formData, null, 2));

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

        // Ensure doctor is approved
        if (doctor.status !== 'approved') {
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

        // If patient doesn't exist, create a new one with minimal info
        if (!patient) {
            // Split name into first and last
            const nameParts = (formData.name || 'Anonymous User').split(' ');
            const firstName = nameParts[0];
            const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';

            patient = await prisma.patient.create({
                data: {
                    firstName,
                    middleName: '',
                    lastName: lastName || 'User', // Fallback if no last name
                    phoneNumber,
                    email,
                    age: 0, // Age not collected in form
                    gender: 'Not specified',
                    username: phoneNumber, // Use phone as username for form submissions
                    password: 'temp123', // Temporary password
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

// Get Form Responses by Doctor
app.get('/api/doctors/:doctorId/responses', async (req, res) => {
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
            phoneNumber: r.patient?.phoneNumber
        }));

        res.json({ success: true, responses: formattedResponses });
    } catch (error) {
        console.error('Error fetching responses:', error);
        res.status(500).json({ error: 'Failed to fetch responses' });
    }
});

// Get patient-specific responses (for doctors with allowAccess)
app.get('/api/doctors/:doctorId/patients/:patientId/responses', async (req, res) => {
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

// Get Chart Data for Doctor Dashboard
app.get('/api/doctors/:doctorId/chart-data', async (req, res) => {
    try {
        const { doctorId } = req.params;
        const { clinicId } = req.query;

        const where = { doctorId };
        if (clinicId && clinicId !== 'all') {
            where.clinicId = clinicId;
        }

        // Get all form responses for this doctor (optionally filtered by clinic)
        const responses = await prisma.formResponse.findMany({
            where,
            select: {
                submittedAt: true
            },
            orderBy: {
                submittedAt: 'asc'
            }
        });

        // Group by date and count
        const dateGroups = {};
        responses.forEach(response => {
            const date = new Date(response.submittedAt);
            const dateKey = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            dateGroups[dateKey] = (dateGroups[dateKey] || 0) + 1;
        });

        // Convert to arrays for chart
        const labels = Object.keys(dateGroups);
        const scanValues = Object.values(dateGroups);

        // Calculate cumulative rewards (10 points per form submission)
        const rewardValues = [];
        let cumulativeRewards = 0;
        scanValues.forEach(submissions => {
            cumulativeRewards += submissions * 10;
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

// Get all patients (for admin)
app.get('/api/patients', async (req, res) => {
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
app.get('/api/doctors', async (req, res) => {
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
app.get('/api/doctors/:doctorId/admin-notifications', async (req, res) => {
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

app.use('/api/qr', qrRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/webhook', webhookRoutes);

// Generate PDF Report
app.get('/api/responses/:responseId/pdf', async (req, res) => {
    try {
        const { responseId } = req.params;

        const response = await prisma.formResponse.findUnique({
            where: { id: responseId },
            include: {
                patient: true
            }
        });

        if (!response) {
            return res.status(404).json({ error: 'Response not found' });
        }

        const formDataName = response.formData?.name;
        const dbName = `${response.patient.firstName || ''} ${response.patient.lastName || ''}`.trim();

        // Use form data name if available, otherwise DB name, otherwise Guest
        let patientName = formDataName || (dbName !== 'Anonymous User' ? dbName : 'Guest User');
        if (!patientName || patientName === 'Anonymous User') patientName = 'Guest User';

        const date = new Date(response.submittedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

        const pdfBuffer = await generatePDFResponse(patientName, date, response.formData);

        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="SleepAssessment-${patientName.replace(/\s+/g, '-')}.pdf"`,
            'Content-Length': pdfBuffer.length
        });

        res.send(pdfBuffer);

    } catch (error) {
        console.error('PDF Generation Error:', error);
        res.status(500).json({ error: 'Failed to generate report' });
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

