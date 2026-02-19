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

// In-memory storage shared with admin routes
const qrRequests = new Map();
const approvedDoctors = new Set();

// Store doctors with their QR codes (in-memory for now, will be replaced by DB)
const doctorQRCodes = new Map();

// Supabase bucket name
const BUCKET_NAME = 'qr_codes';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

/**
 * Request QR code generation (Doctor submits request)
 * POST /api/qr/request
 * Body: { doctorId, doctorName }
 */
router.post('/request', async (req, res) => {
    const { doctorId, doctorName } = req.body;

    if (!doctorId || !doctorName) {
        return res.status(400).json({ 
            success: false, 
            message: 'Doctor ID and name are required' 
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
                message: 'Your doctor account must be approved by admin before requesting a QR code',
                doctorStatus: doctor.status
            });
        }

        // Check if there's already a pending or approved request
        const existingRequest = qrRequests.get(doctorId);
        
        if (existingRequest && (existingRequest.status === 'pending' || existingRequest.status === 'approved' || existingRequest.status === 'generated')) {
            return res.json({
                success: true,
                message: `Request already ${existingRequest.status}`,
                status: existingRequest.status
            });
        }

        // Check if doctor already has QR code in database
        if (doctor.qrCode && doctor.qrCodeImageUrl) {
            return res.json({
                success: true,
                message: 'QR code already exists',
                status: 'generated',
                qr_code: doctor.qrCode,
                qr_code_image_url: doctor.qrCodeImageUrl
            });
        }

        // Create new request (pending admin approval)
        const request = {
            doctorId,
            doctorName,
            status: 'pending',
            requestedAt: new Date().toISOString()
        };

        qrRequests.set(doctorId, request);

        return res.json({
            success: true,
            message: 'QR generation request submitted successfully. Waiting for admin approval.',
            status: 'pending'
        });

    } catch (error) {
        console.error('Request submission error:', error);
        return res.status(500).json({ 
            success: false, 
            message: 'Server error during request submission',
            error: error.message
        });
    }
});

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
 * Get QR code status for a doctor
 * GET /api/qr/status/:doctorId
 */
router.get('/status/:doctorId', async (req, res) => {
    const { doctorId } = req.params;
    
    try {
        // Check database first for existing QR
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId },
            select: {
                qrCode: true,
                qrCodeImageUrl: true,
                status: true
            }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found'
            });
        }

        // If doctor is not approved, they can't request QR codes
        if (doctor.status !== 'approved') {
            return res.json({
                success: true,
                status: 'doctor_not_approved',
                doctorStatus: doctor.status,
                message: 'Your doctor account must be approved by admin before requesting a QR code'
            });
        }

        // If QR exists in database, return generated status
        if (doctor.qrCode && doctor.qrCodeImageUrl) {
            return res.json({
                success: true,
                status: 'generated',
                qr_code: doctor.qrCode,
                qr_code_image_url: doctor.qrCodeImageUrl
            });
        }

        // Otherwise check in-memory requests
        const request = qrRequests.get(doctorId);
        
        if (!request) {
            return res.json({ 
                success: true, 
                status: 'no_request',
                message: 'No QR request found. Click to request QR generation.'
            });
        }
        
        return res.json({
            success: true,
            status: request.status,
            ...request
        });
    } catch (error) {
        console.error('Error checking QR status:', error);
        return res.status(500).json({
            success: false,
            message: 'Error checking QR status'
        });
    }
});

/**
 * Get QR code for a doctor (fetch from database)
 * GET /api/qr/:doctorId
 */
router.get('/:doctorId', async (req, res) => {
    const { doctorId } = req.params;
    
    try {
        // Fetch QR code data directly from database
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId },
            select: {
                id: true,
                qrCode: true,
                qrCodeImageUrl: true,
                status: true,
                approvedAt: true
            }
        });

        if (!doctor) {
            return res.status(404).json({ 
                success: false, 
                message: 'Doctor not found'
            });
        }

        if (!doctor.qrCode || !doctor.qrCodeImageUrl) {
            return res.status(404).json({ 
                success: false, 
                message: 'QR code not generated yet',
                status: 'no_qr_code'
            });
        }
        
        return res.json({
            success: true,
            qr_code: doctor.qrCode,
            qr_code_image_url: doctor.qrCodeImageUrl,
            doctor_id: doctor.id,
            generatedAt: doctor.approvedAt
        });
    } catch (error) {
        console.error('Error fetching QR code:', error);
        return res.status(500).json({
            success: false,
            message: 'Error fetching QR code'
        });
    }
});

/**
 * List all generated QR codes (fetch from database)
 * GET /api/qr/list
 */
router.get('/list/all', async (req, res) => {
    try {
        // Fetch all doctors with QR codes from database
        const doctors = await prisma.doctor.findMany({
            where: {
                qrCode: { not: null },
                qrCodeImageUrl: { not: null }
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                qrCode: true,
                qrCodeImageUrl: true,
                hospitalLocation: true,
                approvedAt: true
            },
            orderBy: {
                approvedAt: 'desc'
            }
        });
        
        const qrList = doctors.map(doctor => ({
            doctorId: doctor.id,
            doctorName: `${doctor.firstName} ${doctor.lastName}`,
            hospitalLocation: doctor.hospitalLocation,
            qr_code: doctor.qrCode,
            qr_code_image_url: doctor.qrCodeImageUrl,
            generatedAt: doctor.approvedAt
        }));
        
        return res.json({
            success: true,
            count: qrList.length,
            qrCodes: qrList
        });
    } catch (error) {
        console.error('Error fetching QR codes list:', error);
        return res.status(500).json({
            success: false,
            message: 'Error fetching QR codes list'
        });
    }
});

export { qrRequests, approvedDoctors };
export default router;
