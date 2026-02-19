import express from 'express';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();

// Initialize Prisma client with pg adapter (required for Prisma 7)
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

router.get('/', async (req, res) => {
  try {
    const docs = await prisma.formResponse.findMany({
      include: { 
        patient: true,
        doctor: {
          select: {
            firstName: true,
            lastName: true,
            hospitalLocation: true
          }
        },
        clinic: {
          select: {
            clinicName: true,
            location: true
          }
        }
      },
      orderBy: { submittedAt: 'desc' },
      take: 100,
    });

    const responses = docs.map((r) => ({
      id: r.id,
      patientName: r.patient ? `${r.patient.firstName || ''} ${r.patient.lastName || ''}`.trim() : 'Anonymous User',
      doctorName: r.doctor ? `Dr. ${r.doctor.firstName} ${r.doctor.lastName}` : 'Unknown',
      hospitalLocation: r.doctor?.hospitalLocation || 'Unknown',
      clinicName: r.clinic?.clinicName || 'N/A',
      clinicLocation: r.clinic?.location || 'N/A',
      date: r.submittedAt,
      formData: r.formData,
      phoneNumber: r.patient?.phoneNumber,
      email: r.patient?.email
    }));

    return res.json({ success: true, responses });
  } catch (err) {
    console.error('Error fetching responses via Prisma:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to load responses from database.',
      error: err.message
    });
  }
});

export default router;
