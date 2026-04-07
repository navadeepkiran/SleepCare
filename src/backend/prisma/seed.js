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

// Generate realistic form data in the new YouForm format
function generateFormData() {
  const ages = ['Less than 30', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60 or older'];
  const genders = ['Woman', 'Man', 'Non-binary', 'Prefer not to say'];
  const fallAsleepTimes = ['Less than 15 minutes', '15-30 minutes', '31-60 minutes', 'More than 60 minutes'];
  const sleepDurations = ['Less than 5 hours', '5-6 hours', '7-8 hours', 'More than 8 hours'];
  const wakeUpRefreshed = ['Never', 'Occasionally (1-2 days a week)', 'Often (3-5 days a week)', 'Always'];
  const yesNoOptions = ['Yes', 'No'];
  const yesNoDontKnow = ['Yes', 'No', "Don't know"];
  const screenUsageOptions = ['Every night', '3-5 days/week', '1-2 days/week', 'Never'];
  const physicalConditionOptions = [
    'Diabetes/Hypertension/Thyroid (Metabolic/Endocrine Disorders)',
    'Heart & Circulatory (Cardiovascular Disease / Stroke / TIA)',
    'Neurodegenerative Disease (Parkinsons / Alzheimers etc.)',
    'Chronic pain (Arthritis / Fibromyalgia / Migraine or Frequent Headaches)',
    'Respiratory & Digestive Conditions (Asthma / Lung Disease / GERD)',
    'Cancer',
    'None of the above',
  ];
  const mentalConditionOptions = [
    'ADHD', 'Autism', 'Anxiety', 'Depression', 'Phobia(s)', 'PTSD', 'None of the above',
  ];
  const cities = ['Mumbai', 'Delhi', 'Bengaluru', 'Pune', 'Chennai', 'Hyderabad', 'Kolkata'];

  // Pick random physical conditions (1-3 or none)
  let physicalConditions;
  if (Math.random() > 0.4) {
    physicalConditions = ['None of the above'];
  } else {
    const count = Math.floor(Math.random() * 3) + 1;
    physicalConditions = [];
    const available = physicalConditionOptions.filter(c => c !== 'None of the above');
    for (let i = 0; i < count && available.length > 0; i++) {
      const idx = Math.floor(Math.random() * available.length);
      physicalConditions.push(available.splice(idx, 1)[0]);
    }
  }

  // Pick random mental conditions
  let mentalConditions;
  if (Math.random() > 0.35) {
    mentalConditions = ['None of the above'];
  } else {
    const count = Math.floor(Math.random() * 3) + 1;
    mentalConditions = [];
    const available = mentalConditionOptions.filter(c => c !== 'None of the above');
    for (let i = 0; i < count && available.length > 0; i++) {
      const idx = Math.floor(Math.random() * available.length);
      mentalConditions.push(available.splice(idx, 1)[0]);
    }
  }

  return {
    age: randomChoice(ages),
    gender: randomChoice(genders),
    height: String(Math.floor(Math.random() * 40) + 150), // 150-190 cm
    weight: String(Math.floor(Math.random() * 50) + 45),  // 45-95 kg
    fallAsleepTime: randomChoice(fallAsleepTimes),
    sleepDuration: randomChoice(sleepDurations),
    wakeUpRefreshed: randomChoice(wakeUpRefreshed),
    snore: randomChoice(yesNoDontKnow),
    stopBreathing: randomChoice(yesNoDontKnow),
    daytimeTiredness: randomChoice(yesNoOptions),
    sleepMeds: randomChoice(yesNoOptions),
    screenUsage: randomChoice(screenUsageOptions),
    screenTime: randomChoice(screenUsageOptions), // alias for backward compat
    physicalConditions,
    mentalConditions,
    troubleFallingAsleep: randomChoice(yesNoOptions),
    racingThoughts: randomChoice(yesNoOptions),
    wakeUpEarly: randomChoice(yesNoOptions),
    nightAwakenings: randomChoice(yesNoOptions),
    city: randomChoice(cities),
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
          status: 'approved',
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
          status: 'approved',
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
          status: 'approved',
        },
      }),
    ]);
    console.log(`Created ${doctors.length} doctors`);
  } else {
    console.log(`Doctors already exist: ${doctors.length}`);
  }

  // Create or get clinics for each doctor
  const clinics = [];
  for (const doctor of doctors) {
    let clinic = await prisma.clinic.findFirst({
      where: { doctorId: doctor.id, isDefault: true }
    });
    if (!clinic) {
      clinic = await prisma.clinic.create({
        data: {
          doctorId: doctor.id,
          clinicName: doctor.hospitalLocation,
          location: doctor.hospitalLocation,
          isDefault: true,
          status: 'generated',
          approvedAt: new Date(),
        }
      });
      console.log(`Created default clinic for ${doctor.username}: ${clinic.id}`);
    } else {
      console.log(`Clinic already exists for ${doctor.username}: ${clinic.id}`);
    }
    clinics.push(clinic);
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

    const username = `${firstName.toLowerCase()}_${lastName.toLowerCase()}${i}`;
    const phoneNumber = `+9191234${String(56780 + i).padStart(5, '0')}`;
    const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${i}@email.com`;

    let patient = await prisma.patient.findUnique({ where: { username } });
    if (!patient) {
      patient = await prisma.patient.create({
        data: {
          firstName: firstName,
          middleName: Math.random() > 0.5 ? randomChoice(['Kumar', 'Singh', 'Devi', '']) : '',
          lastName: lastName,
          phoneNumber,
          email,
          age: age,
          gender: gender,
          username,
          password: 'patient123',
        },
      });
    }
    patients.push(patient);
  }
  console.log(`Created ${patients.length} patients`);

  // Create form responses - one per patient, distributed among doctors & clinics
  const startDate = new Date('2025-12-01');
  const endDate = new Date('2026-02-04');

  console.log('Creating form responses with YouForm-format data...');
  const formResponses = [];
  for (let i = 0; i < patients.length; i++) {
    const doctorIndex = i % doctors.length;
    const submittedAt = randomDate(startDate, endDate);
    const formData = generateFormData();

    // Add patient-specific fields to formData
    formData.firstName = patients[i].firstName;
    formData.lastName = patients[i].lastName;
    formData.name = `${patients[i].firstName} ${patients[i].lastName}`;
    formData.email = patients[i].email;
    formData.phoneNumber = patients[i].phoneNumber;

    const existingResponse = await prisma.formResponse.findFirst({
      where: { patientId: patients[i].id }
    });

    if (!existingResponse) {
      const response = await prisma.formResponse.create({
        data: {
          patientId: patients[i].id,
          doctorId: doctors[doctorIndex].id,
          clinicId: clinics[doctorIndex].id,
          formData: formData,
          submittedAt: submittedAt,
        },
      });
      formResponses.push(response);
    }
  }
  console.log(`Created ${formResponses.length} new form responses`);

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
