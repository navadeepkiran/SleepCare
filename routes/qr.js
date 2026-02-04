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
        // Check if there's already a pending or approved request
        const existingRequest = qrRequests.get(doctorId);
        
        if (existingRequest && (existingRequest.status === 'pending' || existingRequest.status === 'approved')) {
            return res.json({
                success: true,
                message: `Request already ${existingRequest.status}`,
                status: existingRequest.status
            });
        }

        // Create new request
        const request = {
            doctorId,
            doctorName,
            status: 'pending',
            requestedAt: new Date().toISOString()
        };

        qrRequests.set(doctorId, request);

        return res.json({
            success: true,
            message: 'QR generation request submitted successfully',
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
 * Generate QR code for a doctor
 * POST /api/qr/generate
 * Body: { doctorId, doctorName }
 */
router.post('/generate', async (req, res) => {
    const { doctorId, doctorName } = req.body;

    if (!doctorId || !doctorName) {
        return res.status(400).json({ 
            success: false, 
            message: 'Doctor ID and name are required' 
        });
    }

    try {
        // Create the form URL with doctor ID as query parameter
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

        // Create filename
        const timestamp = Date.now();
        const safeName = doctorName.replace(/[^a-zA-Z0-9]/g, '_');
        const filename = `qr_doctor_${doctorId}_${safeName}_${timestamp}.png`;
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
            return res.status(500).json({
                success: false,
                message: 'Failed to upload QR code to storage',
                error: uploadError.message
            });
        }

        // Get public URL
        const { data: publicUrlData } = supabase.storage
            .from(BUCKET_NAME)
            .getPublicUrl(filePath);

        const result = {
            success: true,
            qr_code: formUrl,  // The URL that QR encodes
            qr_code_image_url: publicUrlData.publicUrl,  // Public URL to the QR image
            filename: filename,
            doctor_id: doctorId
        };

        console.log('Attempting to update doctor QR fields:', {
            doctorId,
            qrCode: formUrl,
            qrCodeImageUrl: publicUrlData.publicUrl
        });

        // Store in database
        const updatedDoctor = await prisma.doctor.update({
            where: { id: doctorId },
            data: {
                qrCode: formUrl,
                qrCodeImageUrl: publicUrlData.publicUrl,
                status: 'approved'
            }
        });

        console.log('Doctor QR fields updated successfully:', {
            id: updatedDoctor.id,
            qrCode: updatedDoctor.qrCode,
            qrCodeImageUrl: updatedDoctor.qrCodeImageUrl
        });

        // Also store in memory for backward compatibility
        doctorQRCodes.set(doctorId, {
            qr_code: result.qr_code,
            qr_code_image_url: result.qr_code_image_url,
            filename: result.filename,
            generatedAt: new Date().toISOString()
        });

        // Update request status to generated
        const request = qrRequests.get(doctorId);
        if (request) {
            request.status = 'generated';
            qrRequests.set(doctorId, request);
        }

        return res.json(result);

    } catch (error) {
        console.error('QR generation error:', error);
        return res.status(500).json({ 
            success: false, 
            message: 'Server error during QR generation',
            error: error.message
        });
    }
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

        // If QR exists in database, return generated status
        if (doctor && doctor.qrCode && doctor.qrCodeImageUrl) {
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
 * Get QR code for a doctor
 * GET /api/qr/:doctorId
 */
router.get('/:doctorId', (req, res) => {
    const { doctorId } = req.params;
    
    const request = qrRequests.get(doctorId);
    
    if (!request || request.status !== 'generated') {
        return res.status(404).json({ 
            success: false, 
            message: 'QR code not generated yet',
            status: request?.status || 'no_request'
        });
    }
    
    return res.json({
        success: true,
        qr_code: request.qr_code,
        qr_code_image_url: request.qr_code_image_url,
        filename: request.filename,
        generatedAt: request.generatedAt
    });
});

/**
 * List all generated QR codes
 * GET /api/qr/list
 */
router.get('/list/all', (req, res) => {
    const qrList = Array.from(doctorQRCodes.entries()).map(([doctorId, data]) => ({
        doctorId,
        ...data
    }));
    
    return res.json({
        success: true,
        count: qrList.length,
        qrCodes: qrList
    });
});

export { qrRequests, approvedDoctors };
export default router;
