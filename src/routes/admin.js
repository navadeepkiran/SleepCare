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
                username: true,
                status: true
            }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found in database'
            });
        }

        // Ensure doctor is approved before generating QR code
        if (doctor.status !== 'approved') {
            return res.status(403).json({
                success: false,
                message: 'Doctor must be approved before QR code can be generated',
                doctorStatus: doctor.status
            });
        }

        // Update request status to approved
        request.status = 'approved';
        request.approvedAt = new Date().toISOString();
        qrRequests.set(doctorId, request);
        approvedDoctors.add(doctorId);

        // Automatically generate QR code after approval
        const formUrl = `${FRONTEND_URL}/form?docId=${doctorId}`;
        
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
router.get('/doctors', async (req, res) => {
    try {
        const doctors = await prisma.doctor.findMany({
            select: {
                id: true,
                firstName: true,
                middleName: true,
                lastName: true,
                email: true,
                phoneNumber: true,
                hospitalLocation: true,
                username: true,
                status: true,
                allowAccess: true,
                specialty: true,
                qrCodeImageUrl: true,
                createdAt: true,
                approvedAt: true,
            },
            orderBy: { createdAt: 'desc' }
        });

        return res.json({
            success: true,
            count: doctors.length,
            doctors
        });
    } catch (error) {
        console.error('Error fetching doctors:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch doctors',
            error: error.message
        });
    }
});

/**
 * Toggle doctor allow access
 * POST /api/admin/doctors/:doctorId/toggle-access
 */
router.post('/doctors/:doctorId/toggle-access', async (req, res) => {
    const { doctorId } = req.params;

    try {
        // Get current doctor status
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId },
            select: { allowAccess: true }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found'
            });
        }

        // Toggle allowAccess
        const updatedDoctor = await prisma.doctor.update({
            where: { id: doctorId },
            data: { allowAccess: !doctor.allowAccess }
        });

        return res.json({
            success: true,
            message: `Access ${updatedDoctor.allowAccess ? 'enabled' : 'disabled'}`,
            allowAccess: updatedDoctor.allowAccess
        });
    } catch (error) {
        console.error('Error toggling doctor access:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to toggle access',
            error: error.message
        });
    }
});

/**
 * Get all pending doctor registrations (Admin only)
 * GET /api/admin/pending-doctors
 */
router.get('/pending-doctors', async (req, res) => {
    try {
        const pendingDoctors = await prisma.doctor.findMany({
            where: { status: 'pending' },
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
            },
            orderBy: { createdAt: 'desc' }
        });

        return res.json({
            success: true,
            count: pendingDoctors.length,
            doctors: pendingDoctors
        });
    } catch (error) {
        console.error('Error fetching pending doctors:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch pending doctors',
            error: error.message
        });
    }
});

/**
 * Approve a doctor registration (Admin only)
 * POST /api/admin/approve-doctor
 * Body: { doctorId }
 */
router.post('/approve-doctor', async (req, res) => {
    const { doctorId } = req.body;

    if (!doctorId) {
        return res.status(400).json({
            success: false,
            message: 'Doctor ID is required'
        });
    }

    try {
        // Check if doctor exists
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found'
            });
        }

        if (doctor.status === 'approved') {
            return res.json({
                success: true,
                message: 'Doctor is already approved',
                doctorId
            });
        }

        // Update doctor status to approved
        const updatedDoctor = await prisma.doctor.update({
            where: { id: doctorId },
            data: {
                status: 'approved',
                approvedAt: new Date()
            }
        });

        return res.json({
            success: true,
            message: 'Doctor registration approved successfully',
            doctor: {
                id: updatedDoctor.id,
                name: `${updatedDoctor.firstName} ${updatedDoctor.lastName}`,
                status: updatedDoctor.status
            }
        });
    } catch (error) {
        console.error('Error approving doctor:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to approve doctor',
            error: error.message
        });
    }
});

/**
 * Reject a doctor registration (Admin only)
 * POST /api/admin/reject-doctor
 * Body: { doctorId, reason }
 */
router.post('/reject-doctor', async (req, res) => {
    const { doctorId, reason } = req.body;

    if (!doctorId) {
        return res.status(400).json({
            success: false,
            message: 'Doctor ID is required'
        });
    }

    try {
        // Check if doctor exists
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found'
            });
        }

        // Update doctor status to rejected
        await prisma.doctor.update({
            where: { id: doctorId },
            data: {
                status: 'rejected'
            }
        });

        return res.json({
            success: true,
            message: 'Doctor registration rejected',
            doctorId,
            reason: reason || 'No reason provided'
        });
    } catch (error) {
        console.error('Error rejecting doctor:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to reject doctor',
            error: error.message
        });
    }
});

/**
 * Delete a doctor (Admin only)
 * DELETE /api/admin/doctors/:doctorId
 */
router.delete('/doctors/:doctorId', async (req, res) => {
    const { doctorId } = req.params;

    if (!doctorId) {
        return res.status(400).json({
            success: false,
            message: 'Doctor ID is required'
        });
    }

    try {
        // Check if doctor exists
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found'
            });
        }

        // Delete the doctor (this will cascade delete related records)
        await prisma.doctor.delete({
            where: { id: doctorId }
        });

        return res.json({
            success: true,
            message: 'Doctor deleted successfully',
            doctorId
        });
    } catch (error) {
        console.error('Error deleting doctor:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete doctor',
            error: error.message
        });
    }
});

/**
 * Revoke QR code for a doctor (Admin only)
 * POST /api/admin/doctors/:doctorId/revoke-qr
 */
router.post('/doctors/:doctorId/revoke-qr', async (req, res) => {
    const { doctorId } = req.params;

    if (!doctorId) {
        return res.status(400).json({
            success: false,
            message: 'Doctor ID is required'
        });
    }

    try {
        // Check if doctor exists
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found'
            });
        }

        // Clear QR code data
        const updatedDoctor = await prisma.doctor.update({
            where: { id: doctorId },
            data: {
                qrCode: null,
                qrCodeImageUrl: null
            }
        });

        return res.json({
            success: true,
            message: 'QR code revoked successfully',
            doctorId
        });
    } catch (error) {
        console.error('Error revoking QR code:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to revoke QR code',
            error: error.message
        });
    }
});

// Export the storage maps so QR routes can access them
export default router;
