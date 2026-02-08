import express from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();
const SECRET_KEY = process.env.SECRET_KEY || "my_secret_key"; // In production, use environment variable

// Initialize Prisma client
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// Handle preflight requests
router.options('/login', (req, res) => {
    res.sendStatus(200);
});

/**
 * Login endpoint supporting both Admin and Doctor roles
 * POST /api/auth/login
 * Body: { username, password, role }
 */

router.post('/login', async (req, res) => {
    try {
        const { username, password, role } = req.body;

        // If role is specified, only check that specific role
        if (role === 'doctor') {
            const doctor = await prisma.doctor.findUnique({
                where: { username }
            });

            if (doctor && doctor.password === password) {
                // Check if doctor is approved
                if (doctor.status !== 'approved') {
                    return res.status(403).json({ 
                        success: false, 
                        message: "Your account is pending admin approval. Please contact the administrator." 
                    });
                }

                const token = jwt.sign(
                    { 
                        id: doctor.id,
                        username: doctor.username,
                        userType: 'doctor'
                    }, 
                    SECRET_KEY, 
                    { expiresIn: '1h' }
                );
                return res.json({ 
                    success: true, 
                    token,
                    userType: 'doctor',
                    userId: doctor.id,
                    user: {
                        id: doctor.id,
                        firstName: doctor.firstName,
                        lastName: doctor.lastName,
                        hospitalLocation: doctor.hospitalLocation
                    }
                });
            }
            return res.status(401).json({ success: false, message: "Invalid doctor credentials" });
        }

        if (role === 'admin') {
            const admin = await prisma.admin.findUnique({
                where: { username }
            });

            if (admin && admin.password === password) {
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
            return res.status(401).json({ success: false, message: "Invalid admin credentials" });
        }

        // No valid role specified
        return res.status(400).json({ success: false, message: "Please select a role (doctor or admin)" });
    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ success: false, message: "Login failed" });
    }
});

export default router;
