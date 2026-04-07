import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();
// GDPR Art. 32 – security of processing: SECRET_KEY must be set via environment variable
const SECRET_KEY = process.env.SECRET_KEY;
if (!SECRET_KEY) {
    console.error('[FATAL] SECRET_KEY environment variable is not set. Authentication will fail.');
}

// Initialize Prisma client
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// Handle preflight requests
router.options('/login', (req, res) => {
    res.sendStatus(200);
});

/**
 * Check if username exists (admin or doctor)
 * POST /api/auth/check-username
 * Body: { username }
 */
router.post('/check-username', async (req, res) => {
    try {
        const { username } = req.body;
        if (!username) {
            return res.status(400).json({ success: false, message: 'Username is required' });
        }

        const admin = await prisma.admin.findUnique({ where: { username } });
        if (admin) {
            return res.json({ success: true, exists: true });
        }

        const doctor = await prisma.doctor.findUnique({ where: { username } });
        if (doctor) {
            // Only block login UI for statuses that the login endpoint itself will reject
            const blockedStatuses = ['pending_initial_approval', 'pending', 'rejected'];
            if (blockedStatuses.includes(doctor.status)) {
                return res.json({ success: true, exists: true, pending: true });
            }
            return res.json({ success: true, exists: true });
        }

        return res.json({ success: true, exists: false });
    } catch (error) {
        console.error('Check username error:', error);
        return res.status(500).json({ success: false, message: 'Server error' });
    }
});

/**
 * Login endpoint - automatically detects if credentials are for admin or doctor
 * POST /api/auth/login
 * Body: { username, password }
 */
router.post('/login', async (req, res) => {
    try {
        if (!SECRET_KEY) {
            return res.status(500).json({
                success: false,
                message: 'Server misconfiguration: SECRET_KEY is not set'
            });
        }

        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ success: false, message: "Username and password are required" });
        }

        // Try admin first
        const admin = await prisma.admin.findUnique({
            where: { username }
        });

        if (admin) {
            // Check password - handle both bcrypt and plain text for migration
            let isValidPassword = false;
            if (admin.password.startsWith('$2')) {
                // Bcrypt hash
                isValidPassword = await bcrypt.compare(password, admin.password);
            } else {
                // Plain text (for migration)
                isValidPassword = admin.password === password;
            }

            if (isValidPassword) {
                const token = jwt.sign(
                    { 
                        id: admin.id,
                        username: admin.username,
                        userType: 'admin'
                    }, 
                    SECRET_KEY, 
                    { expiresIn: '1h' }
                );
                return res.json({ 
                    success: true, 
                    token,
                    userType: 'admin',
                    userId: admin.id,
                    user: {
                        id: admin.id,
                        username: admin.username
                    }
                });
            }
        }

        // Try doctor
        const doctor = await prisma.doctor.findUnique({
            where: { username }
        });

        if (doctor) {
            // Check password - handle both bcrypt and plain text for migration
            let isValidPassword = false;
            if (doctor.password.startsWith('$2')) {
                // Bcrypt hash
                isValidPassword = await bcrypt.compare(password, doctor.password);
            } else {
                // Plain text (for migration)
                isValidPassword = doctor.password === password;
            }

            if (isValidPassword) {
                // Block doctors that haven't been initially approved yet
                if (doctor.status === 'pending_initial_approval' || doctor.status === 'pending' || doctor.status === 'rejected') {
                    const msg = doctor.status === 'rejected'
                        ? 'Your registration was rejected. Please contact the administrator.'
                        : 'Your account is pending admin approval. Please contact the administrator.';
                    return res.status(403).json({ success: false, message: msg });
                }

                // Allow approved_initial doctors to log in but flag profile completion required
                const requiresProfileCompletion = doctor.status === 'approved_initial';

                // Block doctors whose profile is under final review
                if (doctor.status === 'pending_final_approval') {
                    return res.status(403).json({
                        success: false,
                        message: 'Your profile details are under admin review. Please wait for final approval.'
                    });
                }

                // Treat legacy 'approved' and new 'fully_approved' as full access
                const token = jwt.sign(
                    { 
                        id: doctor.id,
                        username: doctor.username,
                        userType: 'doctor',
                        status: doctor.status
                    }, 
                    SECRET_KEY, 
                    { expiresIn: '1h' }
                );
                return res.json({ 
                    success: true, 
                    token,
                    userType: 'doctor',
                    userId: doctor.id,
                    status: doctor.status,
                    requiresProfileCompletion,
                    user: {
                        id: doctor.id,
                        firstName: doctor.firstName,
                        lastName: doctor.lastName,
                        hospitalLocation: doctor.hospitalLocation,
                        status: doctor.status
                    }
                });
            }
        }

        // No valid credentials found
        return res.status(401).json({ success: false, message: "Invalid username or password" });
    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ success: false, message: "Login failed" });
    }
});

export default router;
