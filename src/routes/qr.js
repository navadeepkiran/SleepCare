import express from 'express';
import QRCode from 'qrcode';
import supabase from '../config/supabase.js';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();

// Initialize Prisma client
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// Supabase bucket name
const BUCKET_NAME = 'qr_codes';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

/**
 * Generate QR code for a doctor (DEPRECATED - use admin approval workflow)
 * POST /api/qr/generate
 * Body: { doctorId, doctorName }
 */
router.post('/generate', async (req, res) => {
    // This endpoint is disabled to enforce admin approval workflow
    return res.status(403).json({
        success: false,
        message: 'Direct QR generation is disabled. Please use the approval workflow: request QR code and wait for admin approval.'
    });
});

/**
 * Get all clinics for a doctor
 * GET /api/qr/clinics/:doctorId
 */
router.get('/clinics/:doctorId', async (req, res) => {
    const { doctorId } = req.params;

    try {
        const clinics = await prisma.clinic.findMany({
            where: { doctorId },
            orderBy: [
                { isDefault: 'desc' },
                { createdAt: 'desc' }
            ]
        });

        return res.json({
            success: true,
            count: clinics.length,
            clinics: clinics.map(clinic => ({
                id: clinic.id,
                clinicName: clinic.clinicName,
                location: clinic.location,
                isDefault: clinic.isDefault,
                qrCode: clinic.qrCode,
                qrCodeImageUrl: clinic.qrCodeImageUrl,
                status: clinic.status,
                requestedAt: clinic.requestedAt,
                approvedAt: clinic.approvedAt,
                totalScans: clinic.totalScans
            }))
        });
    } catch (error) {
        console.error('Error fetching clinics:', error);
        return res.status(500).json({
            success: false,
            message: 'Error fetching clinics'
        });
    }
});

/**
 * Request QR code for a new clinic
 * POST /api/qr/request-clinic
 * Body: { doctorId, clinicName, location }
 */
router.post('/request-clinic', async (req, res) => {
    const { doctorId, clinicName, location } = req.body;

    if (!doctorId || !clinicName || !location) {
        return res.status(400).json({
            success: false,
            message: 'Doctor ID, clinic name, and location are required'
        });
    }

    try {
        // Check if doctor exists and is approved
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId },
            select: { id: true, status: true, firstName: true, lastName: true }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found'
            });
        }

        if (doctor.status !== 'approved') {
            return res.status(403).json({
                success: false,
                message: 'Your account must be approved to request clinic QR codes'
            });
        }

        // Create new clinic with pending status
        const clinic = await prisma.clinic.create({
            data: {
                doctorId,
                clinicName,
                location,
                isDefault: false,
                status: 'pending'
            }
        });

        return res.json({
            success: true,
            message: 'Clinic QR request submitted. Waiting for admin approval.',
            clinic: {
                id: clinic.id,
                clinicName: clinic.clinicName,
                location: clinic.location,
                status: clinic.status
            }
        });
    } catch (error) {
        console.error('Error requesting clinic QR:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to submit clinic QR request'
        });
    }
});

export default router;
