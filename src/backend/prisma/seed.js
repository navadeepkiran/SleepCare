import 'dotenv/config';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// Helper function to generate random date between Dec 1, 2025 and Feb 4, 2026
function randomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

// Helper function to pick random element from array
function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Generate realistic form data
function generateFormData() {
  const sleepQualities = ['Excellent', 'Good', 'Fair', 'Poor', 'Very Poor'];
  const frequencies = ['Never', 'Rarely', 'Sometimes', 'Often', 'Always'];
  const wakeUpFreqs = ['Never', 'Rarely (1-2 times per week)', 'Sometimes (3-4 times per week)', 'Often (5-6 times per week)', 'Always (Every night)'];
  const snoringLevels = ['No', 'Yes - Mild', 'Yes - Moderate', 'Yes - Severe', "Don't Know"];
  const tirednessLevels = ['Not Tired - Feel refreshed', 'Slightly Tired', 'Moderately Tired', 'Very Tired', 'Exhausted'];
  const napFreqs = ['Never', 'Rarely', 'Sometimes (1-2 times per week)', 'Often (3-5 times per week)', 'Daily'];

  return {
    sleepQuality: randomChoice(sleepQualities),
    hoursOfSleep: Math.floor(Math.random() * 9) + 3, // 3-11 hours
    snoring: randomChoice(snoringLevels),
    nightmareFrequency: randomChoice(frequencies),
    difficultyFallingAsleep: randomChoice(frequencies),
    wakeUpAtNight: randomChoice(wakeUpFreqs),
    morningTiredness: randomChoice(tirednessLevels),
    napsDuringDay: randomChoice(napFreqs),
  };
}

async function main() {
  console.log('Starting seed...');

  // Create or get Admins
  let admin1 = await prisma.admin.findUnique({ where: { username: 'admin' } });
  if (!admin1) {
    admin1 = await prisma.admin.create({
      data: {
        username: 'admin',
        password: 'admin123',
        email: 'admin@sleepalfa.com',
      },
    });
    console.log('Created admin:', admin1.username);
  } else {
    console.log('Admin already exists:', admin1.username);
  }

  // Create or get Doctors
  let doctors = await prisma.doctor.findMany({
    where: { username: { in: ['dr_rajesh', 'dr_priya', 'dr_arun'] } }
  });
  
  if (doctors.length === 0) {
    doctors = await Promise.all([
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
        status: 'approved', // Seed doctors are pre-approved for testing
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
        status: 'approved', // Seed doctors are pre-approved for testing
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
        status: 'approved', // Seed doctors are pre-approved for testing
      },
    }),
  ]);
    console.log(`Created ${doctors.length} doctors`);
  } else {
    console.log(`Doctors already exist: ${doctors.length}`);
  }

  // Indian first names
  const firstNames = [
    'Amit', 'Sneha', 'Vikram', 'Anita', 'Rahul', 'Priya', 'Arjun', 'Kavita', 'Rohan', 'Meera',
    'Raj', 'Pooja', 'Sanjay', 'Nisha', 'Karan', 'Deepika', 'Anil', 'Rekha', 'Suresh', 'Anjali',
    'Vijay', 'Lakshmi', 'Manoj', 'Sunita', 'Nitin', 'Shreya', 'Ashok', 'Ritu', 'Praveen', 'Swati',
    'Ravi', 'Geeta', 'Ajay', 'Sapna', 'Ramesh', 'Neha', 'Vishal', 'Shweta', 'Pankaj', 'Asha',
    'Gaurav', 'Divya', 'Sandeep', 'Preeti', 'Naveen', 'Rashmi', 'Avinash', 'Seema', 'Manish', 'Jyoti'
  ];

  const lastNames = [
    'Sharma', 'Patel', 'Singh', 'Kumar', 'Reddy', 'Verma', 'Jain', 'Gupta', 'Mehta', 'Nair',
    'Rao', 'Iyer', 'Das', 'Agarwal', 'Kulkarni', 'Desai', 'Pillai', 'Bose', 'Menon', 'Chopra',
    'Malhotra', 'Sinha', 'Joshi', 'Shah', 'Ghosh', 'Pandey', 'Saxena', 'Mishra', 'Trivedi', 'Bansal'
  ];

  const genders = ['Male', 'Female'];

  // Create 50 Patients
  console.log('Creating 50 patients...');
  const patients = [];
  for (let i = 0; i < 50; i++) {
    const firstName = firstNames[i];
    const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
    const gender = genders[Math.floor(Math.random() * genders.length)];
    const age = Math.floor(Math.random() * 50) + 20; // Age between 20-69
    
    const patient = await prisma.patient.create({
      data: {
        firstName: firstName,
        middleName: Math.random() > 0.5 ? randomChoice(['Kumar', 'Singh', 'Devi', '']) : '',
        lastName: lastName,
        phoneNumber: `+9191234${String(56780 + i).padStart(5, '0')}`,
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${i}@email.com`,
        age: age,
        gender: gender,
        username: `${firstName.toLowerCase()}_${lastName.toLowerCase()}${i}`,
        password: 'patient123',
      },
    });
    patients.push(patient);
  }
  console.log(`Created ${patients.length} patients`);

  // Create form responses - one per patient, distributed among doctors
  // Date range: Dec 1, 2025 to Feb 4, 2026
  const startDate = new Date('2025-12-01');
  const endDate = new Date('2026-02-04');
  
  console.log('Creating form responses...');
  const formResponses = [];
  for (let i = 0; i < patients.length; i++) {
    const doctorIndex = i % doctors.length; // Distribute evenly among doctors
    const submittedAt = randomDate(startDate, endDate);
    
    const response = await prisma.formResponse.create({
      data: {
        patientId: patients[i].id,
        doctorId: doctors[doctorIndex].id,
        formData: generateFormData(),
        submittedAt: submittedAt,
      },
    });
    formResponses.push(response);
  }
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
