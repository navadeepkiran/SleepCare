import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Starting seed...');

  // Create Admins
  const admin1 = await prisma.admin.create({
    data: {
      username: 'admin',
      password: 'admin123',
      email: 'admin@sleepalfa.com',
    },
  });
  console.log('Created admin:', admin1.username);

  // Create Doctors
  const doctors = await Promise.all([
    prisma.doctor.create({
      data: {
        firstName: 'Rajesh',
        middleName: 'Kumar',
        lastName: 'Sharma',
        phoneNumber: '+919876543210',
        email: 'rajesh.sharma@hospital.com',
        age: 45,
        gender: 'Male',
        hospitalLocation: 'Apollo Hospital, Delhi',
        username: 'dr_rajesh',
        password: 'doctor123',
      },
    }),
    prisma.doctor.create({
      data: {
        firstName: 'Priya',
        middleName: '',
        lastName: 'Patel',
        phoneNumber: '+919876543211',
        email: 'priya.patel@hospital.com',
        age: 38,
        gender: 'Female',
        hospitalLocation: 'Fortis Hospital, Mumbai',
        username: 'dr_priya',
        password: 'doctor123',
      },
    }),
    prisma.doctor.create({
      data: {
        firstName: 'Arun',
        middleName: 'Singh',
        lastName: 'Verma',
        phoneNumber: '+919876543212',
        email: 'arun.verma@hospital.com',
        age: 52,
        gender: 'Male',
        hospitalLocation: 'Max Hospital, Bangalore',
        username: 'dr_arun',
        password: 'doctor123',
      },
    }),
  ]);
  console.log(`Created ${doctors.length} doctors`);

  // Create Patients
  const patients = await Promise.all([
    prisma.patient.create({
      data: {
        firstName: 'Amit',
        middleName: 'Kumar',
        lastName: 'Jain',
        phoneNumber: '+919123456780',
        email: 'amit.jain@email.com',
        age: 28,
        gender: 'Male',
        username: 'amit_jain',
        password: 'patient123',
      },
    }),
    prisma.patient.create({
      data: {
        firstName: 'Sneha',
        middleName: '',
        lastName: 'Reddy',
        phoneNumber: '+919123456781',
        email: 'sneha.reddy@email.com',
        age: 32,
        gender: 'Female',
        username: 'sneha_reddy',
        password: 'patient123',
      },
    }),
    prisma.patient.create({
      data: {
        firstName: 'Vikram',
        middleName: 'Singh',
        lastName: 'Rao',
        phoneNumber: '+919123456782',
        email: 'vikram.rao@email.com',
        age: 45,
        gender: 'Male',
        username: 'vikram_rao',
        password: 'patient123',
      },
    }),
    prisma.patient.create({
      data: {
        firstName: 'Anita',
        middleName: 'Devi',
        lastName: 'Singh',
        phoneNumber: '+919123456783',
        email: 'anita.singh@email.com',
        age: 56,
        gender: 'Female',
        username: 'anita_singh',
        password: 'patient123',
      },
    }),
    prisma.patient.create({
      data: {
        firstName: 'Rahul',
        middleName: '',
        lastName: 'Mehta',
        phoneNumber: '+919123456784',
        email: 'rahul.mehta@email.com',
        age: 38,
        gender: 'Male',
        username: 'rahul_mehta',
        password: 'patient123',
      },
    }),
  ]);
  console.log(`Created ${patients.length} patients`);

  // Create some sample form responses
  const formResponses = await Promise.all([
    prisma.formResponse.create({
      data: {
        patientId: patients[0].id,
        doctorId: doctors[0].id,
        formData: {
          sleepQuality: 'Good',
          hoursOfSleep: 7,
          snoring: 'No',
          nightmareFrequency: 'Rarely',
          difficultyFalling: 'Sometimes',
        },
      },
    }),
    prisma.formResponse.create({
      data: {
        patientId: patients[1].id,
        doctorId: doctors[1].id,
        formData: {
          sleepQuality: 'Poor',
          hoursOfSleep: 4,
          snoring: 'Yes',
          nightmareFrequency: 'Often',
          difficultyFalling: 'Always',
        },
      },
    }),
    prisma.formResponse.create({
      data: {
        patientId: patients[2].id,
        doctorId: doctors[0].id,
        formData: {
          sleepQuality: 'Fair',
          hoursOfSleep: 6,
          snoring: 'Sometimes',
          nightmareFrequency: 'Sometimes',
          difficultyFalling: 'Rarely',
        },
      },
    }),
  ]);
  console.log(`Created ${formResponses.length} form responses`);

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
