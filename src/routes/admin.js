import express from 'express';
import crypto from 'crypto';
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
const YOUFORM_FORM_ID = process.env.YOUFORM_FORM_ID;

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

        // Auto-generate QR code for default clinic
        const clinicId = crypto.randomUUID();
        const formUrl = YOUFORM_FORM_ID
            ? `https://app.youform.com/forms/${YOUFORM_FORM_ID}?docId=${doctorId}&clinicId=${clinicId}`
            : `${FRONTEND_URL}/form?docId=${doctorId}&clinicId=${clinicId}`;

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

        // Create filename with doctor name
        const timestamp = Date.now();
        const safeDoctorName = `${doctor.firstName}_${doctor.lastName}`.replace(/[^a-zA-Z0-9_]/g, '_');
        const filename = `qr_${clinicId}_${safeDoctorName}_default_${timestamp}.png`;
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
            console.error('Supabase upload error:', uploadError);
            throw new Error(`Supabase upload failed: ${uploadError.message}`);
        }

        // Get public URL
        const { data: publicUrlData } = supabase.storage
            .from(BUCKET_NAME)
            .getPublicUrl(filePath);

        console.log('Creating default clinic for doctor:', doctorId);

        // Create default clinic with QR code
        const clinic = await prisma.clinic.create({
            data: {
                id: clinicId,
                doctorId: doctorId,
                clinicName: doctor.hospitalLocation,
                location: doctor.hospitalLocation,
                isDefault: true,
                qrCode: formUrl,
                qrCodeImageUrl: publicUrlData.publicUrl,
                status: 'generated',
                approvedAt: new Date()
            }
        });

        // Also update doctor's legacy QR fields for backward compatibility
        await prisma.doctor.update({
            where: { id: doctorId },
            data: {
                qrCode: formUrl,
                qrCodeImageUrl: publicUrlData.publicUrl
            }
        });

        console.log('Default clinic created:', clinic.id);

        return res.json({
            success: true,
            message: 'Doctor approved and default QR code generated successfully',
            doctor: {
                id: updatedDoctor.id,
                name: `${updatedDoctor.firstName} ${updatedDoctor.lastName}`,
                status: updatedDoctor.status
            },
            clinic: {
                id: clinic.id,
                name: clinic.clinicName,
                qrCodeUrl: clinic.qrCodeImageUrl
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

/**
 * Get all pending clinic QR requests
 * GET /api/admin/pending-clinic-requests
 */
router.get('/pending-clinic-requests', async (req, res) => {
    try {
        const pendingClinics = await prisma.clinic.findMany({
            where: { status: 'pending' },
            include: {
                doctor: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        hospitalLocation: true
                    }
                }
            },
            orderBy: { requestedAt: 'desc' }
        });

        return res.json({
            success: true,
            count: pendingClinics.length,
            requests: pendingClinics.map(clinic => ({
                clinicId: clinic.id,
                clinicName: clinic.clinicName,
                location: clinic.location,
                requestedAt: clinic.requestedAt,
                doctor: {
                    id: clinic.doctor.id,
                    name: `${clinic.doctor.firstName} ${clinic.doctor.lastName}`,
                    email: clinic.doctor.email,
                    hospitalLocation: clinic.doctor.hospitalLocation
                }
            }))
        });
    } catch (error) {
        console.error('Error fetching pending clinic requests:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch pending clinic requests'
        });
    }
});

/**
 * Approve a clinic QR request and generate QR code
 * POST /api/admin/approve-clinic
 * Body: { clinicId }
 */
router.post('/approve-clinic', async (req, res) => {
    const { clinicId } = req.body;

    if (!clinicId) {
        return res.status(400).json({
            success: false,
            message: 'Clinic ID is required'
        });
    }

    try {
        // Fetch clinic with doctor details
        const clinic = await prisma.clinic.findUnique({
            where: { id: clinicId },
            include: {
                doctor: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true
                    }
                }
            }
        });

        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found'
            });
        }

        if (clinic.status === 'generated') {
            return res.json({
                success: true,
                message: 'Clinic QR code already generated',
                clinicId
            });
        }

        // Generate form URL with clinicId
        const formUrl = YOUFORM_FORM_ID
            ? `https://app.youform.com/forms/${YOUFORM_FORM_ID}?docId=${clinic.doctorId}&clinicId=${clinicId}`
            : `${FRONTEND_URL}/form?docId=${clinic.doctorId}&clinicId=${clinicId}`;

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

        // Create filename
        const timestamp = Date.now();
        const safeDoctorName = `${clinic.doctor.firstName}_${clinic.doctor.lastName}`.replace(/[^a-zA-Z0-9_]/g, '_');
        const safeClinicName = clinic.clinicName.replace(/[^a-zA-Z0-9_]/g, '_');
        const filename = `qr_${clinicId}_${safeDoctorName}_${safeClinicName}_${timestamp}.png`;
        const filePath = `${clinic.doctorId}/${filename}`;

        // Upload to Supabase Storage
        const { data: uploadData, error: uploadError } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(filePath, qrCodeBuffer, {
                contentType: 'image/png',
                cacheControl: '3600',
                upsert: false
            });

        if (uploadError) {
            console.error('Supabase upload error:', uploadError);
            throw new Error(`Supabase upload failed: ${uploadError.message}`);
        }

        // Get public URL
        const { data: publicUrlData } = supabase.storage
            .from(BUCKET_NAME)
            .getPublicUrl(filePath);

        // Update clinic with QR code data
        const updatedClinic = await prisma.clinic.update({
            where: { id: clinicId },
            data: {
                qrCode: formUrl,
                qrCodeImageUrl: publicUrlData.publicUrl,
                status: 'generated',
                approvedAt: new Date()
            }
        });

        console.log('Clinic QR code generated:', clinicId);

        return res.json({
            success: true,
            message: 'Clinic QR code generated successfully',
            clinic: {
                id: updatedClinic.id,
                name: updatedClinic.clinicName,
                location: updatedClinic.location,
                qrCodeUrl: updatedClinic.qrCodeImageUrl
            }
        });
    } catch (error) {
        console.error('Error approving clinic QR:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to generate clinic QR code',
            error: error.message
        });
    }
});

/**
 * Revoke QR code for a specific clinic (Admin only)
 * POST /api/admin/clinics/:clinicId/revoke
 */
router.post('/clinics/:clinicId/revoke', async (req, res) => {
    const { clinicId } = req.params;

    if (!clinicId) {
        return res.status(400).json({
            success: false,
            message: 'Clinic ID is required'
        });
    }

    try {
        const clinic = await prisma.clinic.findUnique({
            where: { id: clinicId }
        });

        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found'
            });
        }

        // Update clinic status to revoked and clear QR data
        const updatedClinic = await prisma.clinic.update({
            where: { id: clinicId },
            data: {
                status: 'revoked',
                qrCode: null,
                qrCodeImageUrl: null
            }
        });

        return res.json({
            success: true,
            message: 'Clinic QR code revoked successfully',
            clinicId
        });
    } catch (error) {
        console.error('Error revoking clinic QR:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to revoke clinic QR code',
            error: error.message
        });
    }
});

/**
 * Delete a specific clinic (Admin only)
 * DELETE /api/admin/clinics/:clinicId
 */
router.delete('/clinics/:clinicId', async (req, res) => {
    const { clinicId } = req.params;

    if (!clinicId) {
        return res.status(400).json({
            success: false,
            message: 'Clinic ID is required'
        });
    }

    try {
        const clinic = await prisma.clinic.findUnique({
            where: { id: clinicId },
            select: { 
                id: true, 
                isDefault: true,
                clinicName: true
            }
        });

        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found'
            });
        }

        if (clinic.isDefault) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete default clinic'
            });
        }

        // Delete the clinic
        await prisma.clinic.delete({
            where: { id: clinicId }
        });

        return res.json({
            success: true,
            message: 'Clinic deleted successfully',
            clinicId
        });
    } catch (error) {
        console.error('Error deleting clinic:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete clinic',
            error: error.message
        });
    }
});

// Export the storage maps so QR routes can access them
export default router;