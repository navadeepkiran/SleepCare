// Migration script to update existing doctors without proper status
// Run this once to fix existing doctors in the database

import 'dotenv/config';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function fixDoctorStatuses() {
  console.log('🔧 Fixing doctor statuses...\n');

  try {
    // Find all doctors
    const allDoctors = await prisma.doctor.findMany({
      select: {
        id: true,
        firstName: true,
        lastName: true,
        username: true,
        status: true,
        qrCode: true,
        qrCodeImageUrl: true
      }
    });

    console.log(`Found ${allDoctors.length} doctors in database\n`);

    // Categorize doctors
    const withQR = allDoctors.filter(d => d.qrCode && d.qrCodeImageUrl);
    const withoutQR = allDoctors.filter(d => !d.qrCode || !d.qrCodeImageUrl);
    const seededDoctors = allDoctors.filter(d => 
      d.username === 'dr_rajesh' || d.username === 'dr_priya' || d.username === 'dr_arun'
    );

    console.log('📊 Current Status:');
    console.log(`  - Doctors with QR codes: ${withQR.length}`);
    console.log(`  - Doctors without QR codes: ${withoutQR.length}`);
    console.log(`  - Seeded test doctors: ${seededDoctors.length}\n`);

    let updated = 0;

    // Update seeded doctors to 'approved' (for testing)
    for (const doctor of seededDoctors) {
      if (doctor.status !== 'approved') {
        await prisma.doctor.update({
          where: { id: doctor.id },
          data: { status: 'approved' }
        });
        console.log(`✅ Set ${doctor.username} to 'approved' (seeded test doctor)`);
        updated++;
      }
    }

    // Update doctors with QR codes to 'approved' (they were clearly approved before)
    for (const doctor of withQR) {
      if (doctor.status !== 'approved' && !seededDoctors.find(d => d.id === doctor.id)) {
        await prisma.doctor.update({
          where: { id: doctor.id },
          data: { status: 'approved' }
        });
        console.log(`✅ Set ${doctor.username} to 'approved' (has QR code)`);
        updated++;
      }
    }

    // Update doctors without QR codes to 'pending' (unless they're seeded doctors)
    for (const doctor of withoutQR) {
      if (!seededDoctors.find(d => d.id === doctor.id)) {
        // If status is null, undefined, or empty, set to pending
        if (!doctor.status || doctor.status === '' || doctor.status === 'null') {
          await prisma.doctor.update({
            where: { id: doctor.id },
            data: { status: 'pending' }
          });
          console.log(`⏳ Set ${doctor.username} to 'pending' (no QR code)`);
          updated++;
        }
      }
    }

    console.log(`\n✨ Migration complete! Updated ${updated} doctors.`);

    // Show final status counts
    const statusCounts = await prisma.doctor.groupBy({
      by: ['status'],
      _count: true
    });

    console.log('\n📈 Final Status Distribution:');
    statusCounts.forEach(({ status, _count }) => {
      console.log(`  - ${status}: ${_count}`);
    });

  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

fixDoctorStatuses();
