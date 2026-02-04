import express from 'express';
import { qrRequests, approvedDoctors } from './qr.js';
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

const BUCKET_NAME = 'qr_codes';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

/**
 * Get all pending QR requests (Admin only)
 * GET /api/admin/pending-requests
 */
router.get('/pending-requests', (req, res) => {
    const pending = Array.from(qrRequests.entries())
        .filter(([id, request]) => request.status === 'pending')
        .map(([id, request]) => ({
            id,
            ...request
        }));

    return res.json({
        success: true,
        count: pending.length,
        requests: pending
    });
});

/**
 * Approve a QR request (Admin only)
 * POST /api/admin/approve-request
 * Body: { doctorId }
 */
router.post('/approve-request', async (req, res) => {
    const { doctorId } = req.body;

    if (!doctorId) {
        return res.status(400).json({
            success: false,
            message: 'Doctor ID is required'
        });
    }

    const request = qrRequests.get(doctorId);

    if (!request) {
        return res.status(404).json({
            success: false,
            message: 'Request not found'
        });
    }

    try {
        // Fetch doctor details from database
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                username: true
            }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found in database'
            });
        }

        // Update request status to approved
        request.status = 'approved';
        request.approvedAt = new Date().toISOString();
        qrRequests.set(doctorId, request);
        approvedDoctors.add(doctorId);

        // Automatically generate QR code after approval
        const formUrl = `${FRONTEND_URL}/patient-form?docID=${doctorId}`;
        
        // Generate QR code as buffer
        const qrCodeBuffer = await QRCode.toBuffer(formUrl, {
            errorCorrectionLevel: 'H',
            type: 'png',
            quality: 0.95,
            margin: 4,
            width: 500,
            color: {
                dark: '#000000',
                light: '#FFFFFF'
            }
        });

        // Create filename with actual doctor name
        const timestamp = Date.now();
        const safeDoctorName = `${doctor.firstName}_${doctor.lastName}`.replace(/[^a-zA-Z0-9_]/g, '_');
        const filename = `qr_${doctorId}_${safeDoctorName}_${timestamp}.png`;
        const filePath = `${doctorId}/${filename}`;

        // Upload to Supabase Storage
        const { data: uploadData, error: uploadError } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(filePath, qrCodeBuffer, {
                contentType: 'image/png',
                cacheControl: '3600',
                upsert: false
            });

        if (uploadError) {
            throw new Error(`Supabase upload failed: ${uploadError.message}`);
        }

        // Get public URL
        const { data: publicUrlData } = supabase.storage
            .from(BUCKET_NAME)
            .getPublicUrl(filePath);

        console.log('Admin approval: Updating database with QR data for doctor:', doctorId);

        // Update database with QR data
        const updatedDoctor = await prisma.doctor.update({
            where: { id: doctorId },
            data: {
                qrCode: formUrl,
                qrCodeImageUrl: publicUrlData.publicUrl,
                status: 'approved',
                approvedAt: new Date()
            }
        });

        console.log('Database updated:', {
            id: updatedDoctor.id,
            qrCode: updatedDoctor.qrCode,
            qrCodeImageUrl: updatedDoctor.qrCodeImageUrl,
            status: updatedDoctor.status
        });

        // Update request with generated QR data
        request.status = 'generated';
        request.qr_code = formUrl;
        request.qr_code_image_url = publicUrlData.publicUrl;
        request.filename = filename;
        request.generatedAt = new Date().toISOString();
        qrRequests.set(doctorId, request);

        return res.json({
            success: true,
            message: 'QR request approved and QR code generated',
            doctorId,
            request
        });

    } catch (error) {
        console.error('Error approving and generating QR:', error);
        
        // Revert to approved status if generation fails
        request.status = 'approved';
        qrRequests.set(doctorId, request);
        
        return res.status(500).json({
            success: false,
            message: 'Approved but QR generation failed',
            error: error.message
        });
    }
});

/**
 * Reject a QR request (Admin only)
 * POST /api/admin/reject-request
 * Body: { doctorId, reason }
 */
router.post('/reject-request', (req, res) => {
    const { doctorId, reason } = req.body;

    if (!doctorId) {
        return res.status(400).json({
            success: false,
            message: 'Doctor ID is required'
        });
    }

    const request = qrRequests.get(doctorId);

    if (!request) {
        return res.status(404).json({
            success: false,
            message: 'Request not found'
        });
    }

    // Update request status
    request.status = 'rejected';
    request.rejectedAt = new Date().toISOString();
    request.rejectionReason = reason || 'No reason provided';
    qrRequests.set(doctorId, request);

    return res.json({
        success: true,
        message: 'QR request rejected',
        doctorId
    });
});

/**
 * Get all doctors and their status
 * GET /api/admin/doctors
 */
router.get('/doctors', (req, res) => {
    const doctors = Array.from(qrRequests.entries()).map(([id, request]) => ({
        id,
        ...request
    }));

    return res.json({
        success: true,
        count: doctors.length,
        doctors
    });
});

// Export the storage maps so QR routes can access them
export default router;
