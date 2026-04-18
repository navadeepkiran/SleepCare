import express from 'express';
import { qrRequests, approvedDoctors } from './qr.js';
import QRCode from 'qrcode';
import supabase from '../config/supabase.js';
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

const BUCKET_NAME = 'qr_codes';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
// QR codes point to booking page with doctorId parameter for reward tracking
const QR_BASE_URL = `${FRONTEND_URL}/booking`;

const CALCOM_API_BASE = process.env.CALCOM_API_BASE || 'https://api.cal.com';
const CALCOM_WEBHOOK_SECRET = process.env.CALCOM_WEBHOOK_SECRET || '';
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5001';

/** Fetch and return the default schedule JSON from cal.com for a given API key. */
async function fetchCalcomSchedule(calApiKey) {
    const resp = await fetch(`${CALCOM_API_BASE}/v2/schedules`, {
        headers: {
            'Authorization': `Bearer ${calApiKey}`,
            'cal-api-version': '2024-06-11'
        }
    });
    if (!resp.ok) {
        const body = await resp.text().catch(() => '');
        throw new Error(`cal.com schedules API returned ${resp.status}: ${body}`);
    }
    const body = await resp.json();
    const schedules = body.data || [];
    const defaultSchedule = schedules.find(s => s.isDefault) || schedules[0] || null;
    if (!defaultSchedule) throw new Error('No schedule found for this cal.com API key');
    return {
        availability: defaultSchedule.availability || [],
        overrides: defaultSchedule.overrides || [],
        timeZone: defaultSchedule.timeZone || 'Asia/Kolkata'
    };
}

/** Register a cal.com webhook for a coach's API key; returns the webhook ID. */
async function registerCalcomWebhook(calApiKey) {
    const resp = await fetch(`${CALCOM_API_BASE}/v2/webhooks`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${calApiKey}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            active: true,
            subscriberUrl: `${BACKEND_URL}/api/webhook/calcom`,
            triggers: ['BOOKING_CREATED', 'BOOKING_CANCELLED', 'BOOKING_RESCHEDULED', 'OOO_CREATED'],
            secret: CALCOM_WEBHOOK_SECRET || undefined
        })
    });
    if (!resp.ok) {
        const body = await resp.text().catch(() => '');
        throw new Error(`cal.com webhooks API returned ${resp.status}: ${body}`);
    }
    const body = await resp.json();
    return String(body.data?.id || '');
}

/** Delete a cal.com webhook by its ID. Non-fatal — logs errors but doesn't throw. */
async function deleteCalcomWebhook(calApiKey, webhookId) {
    if (!webhookId) return;
    try {
        await fetch(`${CALCOM_API_BASE}/v2/webhooks/${webhookId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${calApiKey}` }
        });
    } catch (err) {
        console.warn(`[deleteCalcomWebhook] Failed to delete webhook ${webhookId}:`, err?.message);
    }
}

// ─── Persistent admin action log (stored in DB) ───
async function addLog(action, details) {
    prisma.adminLog.create({
        data: {
            action,
            doctorId:   details.doctorId   ?? null,
            doctorName: details.doctorName ?? null,
            clinicId:   details.clinicId   ?? null,
            clinicName: details.clinicName ?? null,
            reason:     details.reason     ?? null,
        }
    }).catch(err => console.error('[addLog error]', err));
}

/**
 * Get all pending QR requests (Admin only)
 * GET /api/admin/pending-requests
 * Returns both legacy doctor-level QR requests and clinic QR requests
 */
router.get('/pending-requests', async (req, res) => {
    try {
        // Legacy in-memory doctor-level requests
        const inMemoryPending = Array.from(qrRequests.entries())
            .filter(([id, request]) => request.status === 'pending' && !request.type)
            .map(([id, request]) => ({
                id,
                ...request
            }));

        // DB-backed clinic requests
        const pendingClinics = await prisma.clinic.findMany({
            // Only show true QR requests from already approved doctors.
            // Final-approval profile clinics (doctor status: pending_final_approval)
            // must stay in the Final Approvals tab, not QR Requests.
            where: {
                status: 'pending',
                doctor: {
                    status: { in: ['approved', 'fully_approved'] }
                }
            },
            include: {
                doctor: {
                    select: { firstName: true, lastName: true }
                }
            },
            orderBy: { requestedAt: 'desc' }
        });

        const clinicRequests = pendingClinics.map(c => ({
            id: `clinic_${c.id}`,
            doctorId: c.doctorId,
            doctorName: `${c.doctor.firstName} ${c.doctor.lastName}`.trim(),
            clinicId: c.id,
            clinicName: c.clinicName,
            location: c.location,
            status: 'pending',
            requestedAt: c.requestedAt.toISOString(),
            type: 'clinic'
        }));

        const allPending = [...inMemoryPending, ...clinicRequests];

        return res.json({
            success: true,
            count: allPending.length,
            requests: allPending
        });
    } catch (error) {
        console.error('Error fetching pending requests:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch pending requests' });
    }
});

/**
 * Approve a QR request (Admin only)
 * POST /api/admin/approve-request
 * Body: { doctorId } for legacy requests, or { doctorId, clinicId } for clinic requests
 */
router.post('/approve-request', async (req, res) => {
    const { doctorId, clinicId } = req.body;

    if (!doctorId) {
        return res.status(400).json({
            success: false,
            message: 'Doctor ID is required'
        });
    }

    // --- Clinic QR approval flow ---
    if (clinicId) {
        try {
            const clinic = await prisma.clinic.findUnique({
                where: { id: clinicId },
                include: { doctor: { select: { id: true, firstName: true, lastName: true, status: true } } }
            });

            if (!clinic) {
                return res.status(404).json({ success: false, message: 'Clinic request not found' });
            }

            const canApproveClinicQr = clinic.doctor.status === 'approved' || clinic.doctor.status === 'fully_approved';
            if (!canApproveClinicQr) {
                return res.status(403).json({ success: false, message: 'Doctor must be approved first' });
            }

            // Generate QR code for this clinic
            const formUrl = `${QR_BASE_URL}?docId=${doctorId}&clinicId=${clinicId}`;

            const qrCodeBuffer = await QRCode.toBuffer(formUrl, {
                errorCorrectionLevel: 'H',
                type: 'png',
                quality: 0.95,
                margin: 4,
                width: 500,
                color: { dark: '#000000', light: '#FFFFFF' }
            });

            const timestamp = Date.now();
            const safeClinicName = clinic.clinicName.replace(/[^a-zA-Z0-9_]/g, '_');
            const filename = `qr_clinic_${clinicId}_${safeClinicName}_${timestamp}.png`;
            const filePath = `${doctorId}/clinics/${filename}`;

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

            const { data: publicUrlData } = supabase.storage
                .from(BUCKET_NAME)
                .getPublicUrl(filePath);

            // Update clinic in DB
            const updatedClinic = await prisma.clinic.update({
                where: { id: clinicId },
                data: {
                    qrCode: formUrl,
                    qrCodeImageUrl: publicUrlData.publicUrl,
                    status: 'generated',
                    approvedAt: new Date()
                }
            });

            // Remove from in-memory map
            qrRequests.delete(`clinic_${clinicId}`);

            addLog('qr_approve', {
                doctorId,
                clinicId,
                clinicName: clinic.clinicName,
                doctorName: `${clinic.doctor.firstName} ${clinic.doctor.lastName}`.trim()
            });

            return res.json({
                success: true,
                message: 'Clinic QR code approved and generated',
                clinic: updatedClinic
            });
        } catch (error) {
            console.error('Error approving clinic QR:', error);
            return res.status(500).json({ success: false, message: 'Failed to approve clinic QR', error: error.message });
        }
    }

    // --- Legacy single-doctor QR approval flow ---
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
        if (!['approved', 'fully_approved'].includes(doctor.status)) {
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
        // For doctor-level approval, get default clinic if available
        const defaultClinic = await prisma.clinic.findFirst({
            where: { doctorId, isDefault: true }
        });
        const formUrl = defaultClinic 
            ? `${QR_BASE_URL}?docId=${doctorId}&clinicId=${defaultClinic.id}`
            : `${QR_BASE_URL}?docId=${doctorId}`;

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
 * Body: { doctorId, reason, clinicId }
 */
router.post('/reject-request', async (req, res) => {
    const { doctorId, reason, clinicId } = req.body;

    if (!doctorId) {
        return res.status(400).json({
            success: false,
            message: 'Doctor ID is required'
        });
    }

    // --- Clinic rejection ---
    if (clinicId) {
        try {
            const clinic = await prisma.clinic.update({
                where: { id: clinicId },
                data: {
                    status: 'rejected',
                    rejectionReason: reason || 'No reason provided'
                },
                include: { doctor: { select: { firstName: true, lastName: true } } }
            });
            qrRequests.delete(`clinic_${clinicId}`);
            addLog('qr_reject', {
                doctorId,
                clinicId,
                clinicName: clinic.clinicName,
                doctorName: `${clinic.doctor.firstName} ${clinic.doctor.lastName}`.trim(),
                reason: reason || 'No reason provided'
            });
            return res.json({ success: true, message: 'Clinic QR request rejected', doctorId });
        } catch (error) {
            console.error('Error rejecting clinic:', error);
            return res.status(500).json({ success: false, message: 'Failed to reject clinic request' });
        }
    }

    // --- Legacy doctor QR rejection ---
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
 * Get all clinics across all doctors (approved)
 * GET /api/admin/clinics
 */
router.get('/clinics', async (req, res) => {
    try {
        const clinics = await prisma.clinic.findMany({
            where: { status: 'generated' },
            select: {
                id: true,
                clinicName: true,
                location: true,
                doctorId: true,
                doctor: {
                    select: {
                        firstName: true,
                        lastName: true
                    }
                }
            },
            orderBy: { clinicName: 'asc' }
        });
        return res.json({ success: true, clinics });
    } catch (error) {
        console.error('Error fetching clinics:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch clinics', error: error.message });
    }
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
                subscription: true,
                subscriptionDate: true,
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
 * Get all pending initial doctor registrations (Admin only)
 * GET /api/admin/pending-doctors
 * Returns doctors with 'pending_initial_approval' or legacy 'pending' status
 */
router.get('/pending-doctors', async (req, res) => {
    try {
        const pendingDoctors = await prisma.doctor.findMany({
            where: { status: { in: ['pending_initial_approval', 'pending'] } },
            select: {
                id: true,
                firstName: true,
                middleName: true,
                lastName: true,
                email: true,
                phoneNumber: true,
                username: true,
                status: true,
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
 * Get all pending FINAL approval doctors (Admin only)
 * GET /api/admin/pending-final-doctors
 * Returns doctors with 'pending_final_approval' status including their clinic/profile details
 */
router.get('/pending-final-doctors', async (req, res) => {
    try {
        const doctors = await prisma.doctor.findMany({
            where: { status: 'pending_final_approval' },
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
                status: true,
                createdAt: true,
                clinics: {
                    where: { isDefault: true },
                    select: { clinicName: true, location: true },
                    take: 1
                }
            },
            orderBy: { createdAt: 'desc' }
        });

        return res.json({
            success: true,
            count: doctors.length,
            doctors
        });
    } catch (error) {
        console.error('Error fetching pending final doctors:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch pending final approval doctors',
            error: error.message
        });
    }
});

/**
 * Approve a doctor registration (Admin only)
 * POST /api/admin/approve-doctor
 * Body: { doctorId }
 * 
 * Stage logic:
 *   pending_initial_approval / pending → approved_initial  (no QR yet)
 *   pending_final_approval            → fully_approved     (QR generated)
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
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found'
            });
        }

        // ── Already fully approved ───────────────────────────────────────────
        if (doctor.status === 'approved' || doctor.status === 'fully_approved') {
            return res.json({ success: true, message: 'Doctor is already fully approved', doctorId });
        }

        // ── Stage 1: Initial registration approval ───────────────────────────
        if (doctor.status === 'pending_initial_approval' || doctor.status === 'pending') {
            const updatedDoctor = await prisma.doctor.update({
                where: { id: doctorId },
                data: { status: 'approved_initial', approvedAt: new Date() }
            });

            addLog('doctor_initial_approve', {
                doctorId,
                doctorName: `${updatedDoctor.firstName} ${updatedDoctor.lastName}`.trim()
            });

            return res.json({
                success: true,
                message: 'Initial registration approved. Doctor can now log in and complete their profile.',
                doctor: { id: updatedDoctor.id, name: `${updatedDoctor.firstName} ${updatedDoctor.lastName}`, status: updatedDoctor.status }
            });
        }

        // ── Stage 2: Final profile approval ─────────────────────────────────
        if (doctor.status === 'pending_final_approval') {
            // Update status to fully_approved
            const updatedDoctor = await prisma.doctor.update({
                where: { id: doctorId },
                data: { status: 'fully_approved', approvedAt: new Date() }
            });

            // Generate QR code for the doctor's default clinic
            try {
                const defaultClinic = await prisma.clinic.findFirst({
                    where: { doctorId, isDefault: true }
                });

                const clinicName = defaultClinic?.clinicName || doctor.hospitalLocation || 'Default Clinic';
                const formUrl = defaultClinic
                    ? `${QR_BASE_URL}?docId=${doctorId}&clinicId=${defaultClinic.id}`
                    : `${QR_BASE_URL}?docId=${doctorId}`;

                const qrCodeBuffer = await QRCode.toBuffer(formUrl, {
                    errorCorrectionLevel: 'H', type: 'png', quality: 0.95,
                    margin: 4, width: 500, color: { dark: '#000000', light: '#FFFFFF' }
                });

                const timestamp = Date.now();
                const safeName = clinicName.replace(/[^a-zA-Z0-9_]/g, '_');
                const filename = `qr_clinic_default_${safeName}_${timestamp}.png`;
                const uploadPath = `${doctorId}/clinics/${filename}`;

                const { error: uploadError } = await supabase.storage
                    .from(BUCKET_NAME)
                    .upload(uploadPath, qrCodeBuffer, { contentType: 'image/png', cacheControl: '3600', upsert: false });

                if (!uploadError) {
                    const { data: publicUrlData } = supabase.storage.from(BUCKET_NAME).getPublicUrl(uploadPath);

                    let clinicRecord;
                    if (defaultClinic) {
                        // Update existing pending clinic
                        const formUrlWithClinic = `${QR_BASE_URL}?docId=${doctorId}&clinicId=${defaultClinic.id}`;
                        const qrBuf2 = await QRCode.toBuffer(formUrlWithClinic, {
                            errorCorrectionLevel: 'H', type: 'png', quality: 0.95,
                            margin: 4, width: 500, color: { dark: '#000000', light: '#FFFFFF' }
                        });
                        const filename2 = `qr_clinic_${defaultClinic.id}_${timestamp}.png`;
                        const uploadPath2 = `${doctorId}/clinics/${filename2}`;
                        const { error: uploadError2 } = await supabase.storage
                            .from(BUCKET_NAME)
                            .upload(uploadPath2, qrBuf2, { contentType: 'image/png', cacheControl: '3600', upsert: false });
                        if (!uploadError2) {
                            const { data: pu2 } = supabase.storage.from(BUCKET_NAME).getPublicUrl(uploadPath2);
                            clinicRecord = await prisma.clinic.update({
                                where: { id: defaultClinic.id },
                                data: { qrCode: formUrlWithClinic, qrCodeImageUrl: pu2.publicUrl, status: 'generated', approvedAt: new Date() }
                            });
                            await prisma.doctor.update({
                                where: { id: doctorId },
                                data: { qrCode: formUrlWithClinic, qrCodeImageUrl: pu2.publicUrl }
                            });
                        }
                    } else {
                        // No clinic yet (edge case): create one
                        clinicRecord = await prisma.clinic.create({
                            data: {
                                doctorId, clinicName,
                                location: doctor.hospitalLocation || 'Primary Location',
                                isDefault: true, status: 'generated',
                                qrCode: formUrl, qrCodeImageUrl: publicUrlData.publicUrl, approvedAt: new Date()
                            }
                        });
                        const formUrlWithClinic = `${QR_BASE_URL}?docId=${doctorId}&clinicId=${clinicRecord.id}`;
                        const qrBuf2 = await QRCode.toBuffer(formUrlWithClinic, {
                            errorCorrectionLevel: 'H', type: 'png', quality: 0.95,
                            margin: 4, width: 500, color: { dark: '#000000', light: '#FFFFFF' }
                        });
                        const filename2 = `qr_clinic_${clinicRecord.id}_${timestamp}.png`;
                        const uploadPath2 = `${doctorId}/clinics/${filename2}`;
                        const { error: uploadError2 } = await supabase.storage
                            .from(BUCKET_NAME)
                            .upload(uploadPath2, qrBuf2, { contentType: 'image/png', cacheControl: '3600', upsert: false });
                        if (!uploadError2) {
                            const { data: pu2 } = supabase.storage.from(BUCKET_NAME).getPublicUrl(uploadPath2);
                            await prisma.clinic.update({ where: { id: clinicRecord.id }, data: { qrCode: formUrlWithClinic, qrCodeImageUrl: pu2.publicUrl } });
                            await prisma.doctor.update({ where: { id: doctorId }, data: { qrCode: formUrlWithClinic, qrCodeImageUrl: pu2.publicUrl } });
                        }
                    }
                } else {
                    console.warn('QR upload failed (non-fatal):', uploadError.message);
                }
            } catch (qrError) {
                console.warn('QR generation failed (non-fatal):', qrError.message);
            }

            addLog('doctor_final_approve', {
                doctorId,
                doctorName: `${updatedDoctor.firstName} ${updatedDoctor.lastName}`.trim()
            });

            return res.json({
                success: true,
                message: 'Doctor fully approved. QR code generated.',
                doctor: { id: updatedDoctor.id, name: `${updatedDoctor.firstName} ${updatedDoctor.lastName}`, status: updatedDoctor.status }
            });
        }

        return res.status(400).json({ success: false, message: `Cannot approve doctor with status: ${doctor.status}` });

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
 *
 * Stage logic:
 *   pending_initial_approval / pending → rejected permanently
 *   pending_final_approval            → reset to approved_initial so doctor can resubmit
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
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found'
            });
        }

        // ── Final-stage rejection: send back for editing ────────────────────
        if (doctor.status === 'pending_final_approval') {
            const updatedDoctor = await prisma.doctor.update({
                where: { id: doctorId },
                data: { status: 'approved_initial' }
            });

            addLog('doctor_final_reject', {
                doctorId,
                doctorName: `${updatedDoctor.firstName} ${updatedDoctor.lastName}`.trim(),
                reason: reason || 'No reason provided'
            });

            return res.json({
                success: true,
                message: 'Profile details sent back for correction. Doctor can resubmit.',
                doctorId,
                reason: reason || 'No reason provided'
            });
        }

        // ── Initial-stage rejection: permanently reject ─────────────────────
        const rejectedDoctor = await prisma.doctor.update({
            where: { id: doctorId },
            data: { status: 'rejected' }
        });

        addLog('doctor_reject', {
            doctorId,
            doctorName: `${rejectedDoctor.firstName} ${rejectedDoctor.lastName}`.trim(),
            reason: reason || 'No reason provided'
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

        const doctorName = `${doctor.firstName} ${doctor.lastName}`.trim();

        // Delete the doctor (this will cascade delete related records)
        await prisma.doctor.delete({
            where: { id: doctorId }
        });

        addLog('doctor_delete', { doctorId, doctorName });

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
            data: { qrCode: null, qrCodeImageUrl: null }
        });

        addLog('qr_revoke', {
            doctorId,
            doctorName: `${doctor.firstName} ${doctor.lastName}`.trim()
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
 * Get admin action logs
 * GET /api/admin/logs
 */
router.get('/logs', async (req, res) => {
    try {
        const logs = await prisma.adminLog.findMany({
            orderBy: { timestamp: 'desc' },
            take: 500
        });
        // normalise shape to match what frontend expects
        const formatted = logs.map(l => ({
            id:         l.id,
            action:     l.action,
            doctorId:   l.doctorId,
            doctorName: l.doctorName,
            clinicId:   l.clinicId,
            clinicName: l.clinicName,
            reason:     l.reason,
            timestamp:  l.timestamp.toISOString()
        }));
        return res.json({ success: true, logs: formatted });
    } catch (err) {
        console.error('Error fetching logs:', err);
        return res.status(500).json({ success: false, error: 'Failed to fetch logs' });
    }
});

/**
 * Get all clinics for a doctor (Admin view)
 * GET /api/admin/doctors/:doctorId/clinics
 */
router.get('/doctors/:doctorId/clinics', async (req, res) => {
    const { doctorId } = req.params;
    try {
        const clinics = await prisma.clinic.findMany({
            where: { doctorId },
            orderBy: [{ isDefault: 'desc' }, { requestedAt: 'desc' }]
        });
        return res.json({ success: true, clinics });
    } catch (error) {
        console.error('Error fetching clinics for doctor:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch clinics' });
    }
});

/**
 * Revoke a clinic QR code (Admin only) — deletes the clinic row entirely
 * POST /api/admin/clinics/:clinicId/revoke
 */
router.post('/clinics/:clinicId/revoke', async (req, res) => {
    const { clinicId } = req.params;
    try {
        // Fetch clinic details before deleting (for the audit log)
        const clinic = await prisma.clinic.findUnique({
            where: { id: clinicId },
            include: { doctor: { select: { id: true, firstName: true, lastName: true } } }
        });

        if (!clinic) {
            return res.status(404).json({ success: false, message: 'Clinic not found' });
        }

        if (clinic.isDefault) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete the default clinic. Delete the doctor instead.'
            });
        }

        const doctorId = clinic.doctor.id;
        const doctorName = `${clinic.doctor.firstName} ${clinic.doctor.lastName}`.trim();

        // Hard-delete the clinic row
        await prisma.clinic.delete({ where: { id: clinicId } });

        addLog('clinic_revoke', { clinicId, clinicName: clinic.clinicName, doctorId, doctorName });

        return res.json({ success: true, message: 'Clinic deleted successfully', doctorId });
    } catch (error) {
        console.error('Error revoking clinic:', error);
        return res.status(500).json({ success: false, message: 'Failed to revoke clinic' });
    }
});

/**
 * Get all sleep coaches (Admin only)
 * GET /api/admin/sleep-coaches
 */
router.get('/sleep-coaches', async (req, res) => {
    try {
        const coaches = await prisma.sleepCoach.findMany({
            orderBy: [{ createdAt: 'desc' }],
            select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                calEventTypeId: true,
                isActive: true,
                totalBookings: true,
                scheduleUpdatedAt: true,
                createdAt: true
                // calApiKey intentionally excluded — never sent to frontend
            }
        });

        return res.json({ success: true, coaches });
    } catch (error) {
        console.error('Error fetching sleep coaches:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch sleep coaches' });
    }
});

/**
 * Add a sleep coach (Admin only)
 * POST /api/admin/sleep-coaches
 * Body: { firstName, lastName, email, calApiKey, calEventTypeId }
 *
 * On add:
 *   1. Creates the coach row in DB
 *   2. Fetches their cal.com schedule and caches it
 *   3. Registers a cal.com webhook for BOOKING_CREATED/CANCELLED/RESCHEDULED/OOO_CREATED
 */
router.post('/sleep-coaches', async (req, res) => {
    try {
        const { firstName, lastName, email, calApiKey, calEventTypeId } = req.body;

        if (!firstName || !lastName || !email || !calApiKey || !calEventTypeId) {
            return res.status(400).json({
                success: false,
                message: 'firstName, lastName, email, calApiKey and calEventTypeId are required'
            });
        }

        const eventTypeIdNum = parseInt(calEventTypeId, 10);
        if (Number.isNaN(eventTypeIdNum)) {
            return res.status(400).json({ success: false, message: 'calEventTypeId must be a number' });
        }

        // Step 1: Fetch schedule from cal.com to validate key and cache hours
        let scheduleCache = null;
        try {
            scheduleCache = await fetchCalcomSchedule(calApiKey);
        } catch (schedErr) {
            return res.status(400).json({
                success: false,
                message: `Could not fetch schedule from cal.com: ${schedErr.message}`
            });
        }

        // Step 2: Create coach row
        const coach = await prisma.sleepCoach.create({
            data: {
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                email: email.trim().toLowerCase(),
                calApiKey: calApiKey.trim(),
                calEventTypeId: eventTypeIdNum,
                scheduleCache,
                scheduleUpdatedAt: new Date(),
                isActive: true
            }
        });

        // Step 3: Register webhook (non-fatal if fails)
        try {
            const webhookId = await registerCalcomWebhook(calApiKey);
            if (webhookId) {
                await prisma.sleepCoach.update({
                    where: { id: coach.id },
                    data: { calWebhookId: webhookId }
                });
            }
        } catch (whErr) {
            console.warn(`[addCoach] Webhook registration failed for coach ${coach.id} (non-fatal):`, whErr.message);
        }

        return res.status(201).json({
            success: true,
            coach: {
                id: coach.id,
                firstName: coach.firstName,
                lastName: coach.lastName,
                email: coach.email,
                calEventTypeId: coach.calEventTypeId,
                isActive: coach.isActive,
                totalBookings: coach.totalBookings,
                scheduleUpdatedAt: coach.scheduleUpdatedAt,
                createdAt: coach.createdAt
            }
        });
    } catch (error) {
        if (error?.code === 'P2002') {
            return res.status(409).json({
                success: false,
                message: 'A coach with this email is already registered'
            });
        }
        console.error('Error creating sleep coach:', error);
        return res.status(500).json({ success: false, message: 'Failed to create sleep coach' });
    }
});

/**
 * Delete a sleep coach (Admin only)
 * DELETE /api/admin/sleep-coaches/:coachId
 * Cleans up the cal.com webhook before deleting.
 */
router.delete('/sleep-coaches/:coachId', async (req, res) => {
    const { coachId } = req.params;
    try {
        const coach = await prisma.sleepCoach.findUnique({ where: { id: coachId } });
        if (!coach) {
            return res.status(404).json({ success: false, message: 'Sleep coach not found' });
        }

        // Deregister cal.com webhook (best-effort)
        await deleteCalcomWebhook(coach.calApiKey, coach.calWebhookId);

        await prisma.sleepCoach.delete({ where: { id: coachId } });

        return res.json({ success: true, message: 'Sleep coach deleted' });
    } catch (error) {
        console.error('Error deleting sleep coach:', error);
        return res.status(500).json({ success: false, message: 'Failed to delete sleep coach' });
    }
});

/**
 * Refresh a coach's cached cal.com schedule (Admin only)
 * POST /api/admin/sleep-coaches/:coachId/refresh-schedule
 * Use this after a coach updates their working hours on cal.com.
 */
router.post('/sleep-coaches/:coachId/refresh-schedule', async (req, res) => {
    const { coachId } = req.params;
    try {
        const coach = await prisma.sleepCoach.findUnique({ where: { id: coachId } });
        if (!coach) {
            return res.status(404).json({ success: false, message: 'Sleep coach not found' });
        }

        const scheduleCache = await fetchCalcomSchedule(coach.calApiKey);
        const updated = await prisma.sleepCoach.update({
            where: { id: coachId },
            data: { scheduleCache, scheduleUpdatedAt: new Date() },
            select: { id: true, scheduleUpdatedAt: true }
        });

        return res.json({
            success: true,
            message: 'Schedule refreshed successfully',
            scheduleUpdatedAt: updated.scheduleUpdatedAt
        });
    } catch (error) {
        console.error('Error refreshing schedule:', error);
        return res.status(500).json({
            success: false,
            message: `Failed to refresh schedule: ${error.message}`
        });
    }
});

/**
 * Toggle sleep coach active status (Admin only)
 * PATCH /api/admin/sleep-coaches/:coachId/toggle
 */
router.patch('/sleep-coaches/:coachId/toggle', async (req, res) => {
    const { coachId } = req.params;

    try {
        const existing = await prisma.sleepCoach.findUnique({ where: { id: coachId } });
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Sleep coach not found' });
        }

        const updated = await prisma.sleepCoach.update({
            where: { id: coachId },
            data: { isActive: !existing.isActive },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                calEventTypeId: true,
                isActive: true,
                totalBookings: true,
                scheduleUpdatedAt: true,
                createdAt: true
            }
        });

        return res.json({ success: true, coach: updated });
    } catch (error) {
        console.error('Error toggling sleep coach:', error);
        return res.status(500).json({ success: false, message: 'Failed to update sleep coach status' });
    }
});

/**
 * Update doctor subscription tier
 * POST /api/admin/update-subscription
 * Body: { doctorId, subscription }
 */
router.post('/update-subscription', async (req, res) => {
    const { doctorId, subscription } = req.body;

    if (!doctorId || !subscription) {
        return res.status(400).json({
            success: false,
            message: 'Doctor ID and subscription tier are required'
        });
    }

    const validTiers = ['none', 'Essential', 'Pro', 'Supreme'];
    if (!validTiers.includes(subscription)) {
        return res.status(400).json({
            success: false,
            message: `Invalid subscription tier. Must be one of: ${validTiers.join(', ')}`
        });
    }

    try {
        const doctor = await prisma.doctor.findUnique({
            where: { id: doctorId }
        });

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: 'Doctor not found'
            });
        }

        const updated = await prisma.doctor.update({
            where: { id: doctorId },
            data: {
                subscription: subscription,
                subscriptionDate: new Date()
            }
        });

        // Log the action (non-blocking)
        try {
            await prisma.adminLog.create({
                data: {
                    action: 'subscription_updated',
                    doctorId,
                    doctorName: `${updated.firstName} ${updated.lastName}`.trim()
                }
            });
        } catch (logError) {
            console.error('Failed to log subscription update:', logError);
        }

        return res.json({
            success: true,
            message: 'Subscription updated successfully',
            doctor: {
                id: updated.id,
                subscription: updated.subscription,
                subscriptionDate: updated.subscriptionDate
            }
        });
    } catch (error) {
        console.error('Error updating subscription:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to update subscription: ' + error.message
        });
    }
});

// ─── Patient management endpoints ───────────────────────────────────────────

const SUBSCRIPTION_POINTS = { Essential: 625, Pro: 1250, Supreme: 2500 };

/**
 * GET /api/admin/patients
 * Same pattern as responses.js (which works) — include patient + doctor,
 * deduplicate by patientId keeping the latest submission.
 */
router.get('/patients', async (req, res) => {
    try {
        const subTierOrder = { none: 0, Essential: 1, Pro: 2, Supreme: 3 };

        // Normalize to last 10 digits for consistent matching across formats
        // e.g. "+919069090690" and "9069090690" both → "9069090690"
        const phoneKey = (p) => p ? String(p).replace(/\D/g, '').slice(-10) : null;

        // ── 1. Fetch all form responses, keep latest per patient ──────────────
        const allResponses = await prisma.formResponse.findMany({
            orderBy: { submittedAt: 'desc' },
            include: {
                patient: true,
                doctor: { select: { id: true, firstName: true, lastName: true } }
            }
        });
        // Latest response per patientId
        const latestByPatient = new Map();
        for (const r of allResponses) {
            if (!latestByPatient.has(r.patientId)) latestByPatient.set(r.patientId, r);
        }
        // Index by normalized phone (primary merge key)
        const formByPhone = new Map();
        for (const r of latestByPatient.values()) {
            const key = phoneKey(r.patient?.phoneNumber);
            if (key && !formByPhone.has(key)) formByPhone.set(key, r);
        }

        // ── 2. Fetch all active bookings ──────────────────────────────────────
        const allBookings = await prisma.coachBooking.findMany({
            where: { status: { notIn: ['cancelled', 'failed'] } },
            orderBy: { createdAt: 'asc' } // asc → first booking is canonical
        });
        // Index by normalized phone: earliest booking, highest subscription
        const bookingByPhone = new Map();
        for (const b of allBookings) {
            const key = phoneKey(b.patientPhone);
            if (!key) continue;
            if (!bookingByPhone.has(key)) {
                bookingByPhone.set(key, {
                    booking: b,
                    subscription: b.subscription ?? 'none',
                    subscriptionDate: b.subscriptionDate ?? null,
                    doctorId: b.doctorId ?? null,
                });
            } else {
                const existing = bookingByPhone.get(key);
                const newSub = b.subscription ?? 'none';
                if ((subTierOrder[newSub] ?? 0) > (subTierOrder[existing.subscription] ?? 0)) {
                    existing.subscription = newSub;
                    existing.subscriptionDate = b.subscriptionDate;
                }
                if (!existing.doctorId && b.doctorId) existing.doctorId = b.doctorId;
            }
        }

        // ── 3. Fetch doctors for bookings ─────────────────────────────────────
        const bookingDoctorIds = [...new Set([...bookingByPhone.values()].map(e => e.doctorId).filter(Boolean))];
        const bookingDoctors = bookingDoctorIds.length > 0
            ? await prisma.doctor.findMany({ where: { id: { in: bookingDoctorIds } }, select: { id: true, firstName: true, lastName: true } })
            : [];
        const bookingDoctorMap = new Map(bookingDoctors.map(d => [d.id, d]));

        // ── 4. Merge by phone number ──────────────────────────────────────────
        const allPhones = new Set([...formByPhone.keys(), ...bookingByPhone.keys()]);
        const seenPatientIds = new Set();
        const result = [];

        for (const phone of allPhones) {
            const formRecord = formByPhone.get(phone) ?? null;
            const bookingEntry = bookingByPhone.get(phone) ?? null;

            if (formRecord && seenPatientIds.has(formRecord.patientId)) continue;
            if (formRecord) seenPatientIds.add(formRecord.patientId);

            // Name + email: booking takes precedence
            let firstName, lastName, email;
            if (bookingEntry) {
                const parts = bookingEntry.booking.patientName.trim().split(/\s+/);
                firstName = parts[0] || '';
                lastName = parts.slice(1).join(' ') || '';
                email = bookingEntry.booking.patientEmail || formRecord?.patient?.email || '';
            } else {
                firstName = formRecord.patient?.firstName || '';
                lastName = formRecord.patient?.lastName || '';
                email = formRecord.patient?.email || '';
            }

            // ID: patient id if form exists (so subscription updates hit Patient model), else booking id
            const id = formRecord ? formRecord.patientId : `booking:${bookingEntry.booking.id}`;

            // Subscription: highest across both sources
            let subscription = 'none', subscriptionDate = null;
            if (formRecord) {
                subscription = formRecord.patient?.subscription ?? 'none';
                subscriptionDate = formRecord.patient?.subscriptionDate ?? null;
            }
            if (bookingEntry) {
                const bSub = bookingEntry.subscription ?? 'none';
                if ((subTierOrder[bSub] ?? 0) > (subTierOrder[subscription] ?? 0)) {
                    subscription = bSub;
                    subscriptionDate = bookingEntry.subscriptionDate;
                }
            }

            // Doctor: booking takes precedence
            let doctorId = null, doctorName = null;
            if (bookingEntry?.doctorId) {
                doctorId = bookingEntry.doctorId;
                const d = bookingDoctorMap.get(doctorId);
                doctorName = d ? `${d.firstName} ${d.lastName}`.trim() : null;
            } else if (formRecord?.doctor) {
                doctorId = formRecord.doctor.id;
                doctorName = `${formRecord.doctor.firstName} ${formRecord.doctor.lastName}`.trim();
            }

            result.push({
                id,
                firstName,
                lastName,
                phoneNumber: phone,
                email,
                subscription,
                subscriptionDate,
                doctorId,
                doctorName,
                bookedDate: bookingEntry ? bookingEntry.booking.createdAt : null,
                submittedDate: formRecord ? formRecord.submittedAt : null,
                latestFormData: formRecord ? (formRecord.formData ?? null) : null,
                source: formRecord && bookingEntry ? 'both' : formRecord ? 'form' : 'booking',
            });
        }

        // Sort: most recent activity first
        result.sort((a, b) => {
            const aDate = new Date(a.submittedDate || a.bookedDate || 0).getTime();
            const bDate = new Date(b.submittedDate || b.bookedDate || 0).getTime();
            return bDate - aDate;
        });

        return res.json({ success: true, count: result.length, patients: result });
    } catch (error) {
        console.error('Error fetching patients:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch patients: ' + error.message });
    }
});

/**
 * POST /api/admin/update-patient-subscription
 * Body: { patientId, subscription }
 * Updates patient subscription and awards points to associated doctor
 */
router.post('/update-patient-subscription', async (req, res) => {
    const { patientId, subscription } = req.body;

    if (!patientId) {
        return res.status(400).json({ success: false, message: 'patientId is required' });
    }

    const validTiers = ['none', 'Essential', 'Pro', 'Supreme'];
    if (!validTiers.includes(subscription)) {
        return res.status(400).json({ success: false, message: 'Invalid subscription tier' });
    }

    // ── Booking-only patient path ─────────────────────────────────────────
    if (patientId.startsWith('booking:')) {
        const bookingId = patientId.slice('booking:'.length);
        try {
            const booking = await prisma.coachBooking.findUnique({
                where: { id: bookingId },
                select: { id: true, patientName: true, patientEmail: true, doctorId: true, subscription: true }
            });

            if (!booking) {
                return res.status(404).json({ success: false, message: 'Booking not found' });
            }

            const newSubDate = subscription === 'none' ? null : new Date();

            // Update all bookings sharing the same email so subscription stays consistent
            if (booking.patientEmail) {
                await prisma.coachBooking.updateMany({
                    where: { patientEmail: { equals: booking.patientEmail, mode: 'insensitive' } },
                    data: { subscription, subscriptionDate: newSubDate }
                });
            } else {
                await prisma.coachBooking.update({
                    where: { id: bookingId },
                    data: { subscription, subscriptionDate: newSubDate }
                });
            }

            // Award points to the doctor
            const doctorId = booking.doctorId ?? null;
            let pointsAwarded = 0;

            if (doctorId && subscription !== 'none') {
                pointsAwarded = SUBSCRIPTION_POINTS[subscription] ?? 0;
                await prisma.doctor.update({
                    where: { id: doctorId },
                    data: { points: { increment: pointsAwarded } }
                });
            }

            try {
                await prisma.adminLog.create({
                    data: {
                        action: 'patient_subscription_updated',
                        doctorId: doctorId ?? undefined,
                        reason: `Booking patient ${booking.patientName} → ${subscription}` + (pointsAwarded ? ` (+${pointsAwarded} pts to doctor)` : '')
                    }
                });
            } catch (logErr) {
                console.error('Failed to log booking patient subscription update:', logErr);
            }

            return res.json({
                success: true,
                message: 'Booking patient subscription updated',
                patient: { id: patientId, subscription, subscriptionDate: newSubDate },
                pointsAwarded,
                doctorId
            });
        } catch (error) {
            console.error('Error updating booking patient subscription:', error);
            return res.status(500).json({ success: false, message: 'Failed to update subscription: ' + error.message });
        }
    }

    // ── Form-response patient path ────────────────────────────────────────
    try {
        const patient = await prisma.patient.findUnique({
            where: { id: patientId },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                subscription: true,
                formResponses: {
                    orderBy: { submittedAt: 'desc' },
                    take: 1,
                    select: { doctorId: true }
                }
            }
        });

        if (!patient) {
            return res.status(404).json({ success: false, message: 'Patient not found' });
        }

        const updated = await prisma.patient.update({
            where: { id: patientId },
            data: {
                subscription,
                subscriptionDate: subscription === 'none' ? null : new Date()
            }
        });

        // Award points to the doctor associated with the latest form response
        const doctorId = patient.formResponses[0]?.doctorId ?? null;
        let pointsAwarded = 0;

        if (doctorId && subscription !== 'none') {
            pointsAwarded = SUBSCRIPTION_POINTS[subscription] ?? 0;
            await prisma.doctor.update({
                where: { id: doctorId },
                data: { points: { increment: pointsAwarded } }
            });
        }

        // Log the action
        try {
            await prisma.adminLog.create({
                data: {
                    action: 'patient_subscription_updated',
                    doctorId: doctorId ?? undefined,
                    reason: `Patient ${patient.firstName} ${patient.lastName} → ${subscription}` + (pointsAwarded ? ` (+${pointsAwarded} pts to doctor)` : '')
                }
            });
        } catch (logErr) {
            console.error('Failed to log patient subscription update:', logErr);
        }

        return res.json({
            success: true,
            message: 'Patient subscription updated',
            patient: { id: updated.id, subscription: updated.subscription, subscriptionDate: updated.subscriptionDate },
            pointsAwarded,
            doctorId
        });
    } catch (error) {
        console.error('Error updating patient subscription:', error);
        return res.status(500).json({ success: false, message: 'Failed to update patient subscription: ' + error.message });
    }
});

// Export the storage maps so QR routes can access them
export default router;
