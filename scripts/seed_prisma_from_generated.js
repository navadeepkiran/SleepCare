#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';

async function main(){
  const prisma = new PrismaClient();
  const file = path.resolve(process.cwd(), '..', 'dassprojsprint1', 'response-feed-demo', 'db.json');
  if(!fs.existsSync(file)){
    console.error('Generated file not found:', file);
    process.exit(1);
  }
  const raw = fs.readFileSync(file,'utf8');
  const obj = JSON.parse(raw);
  const responses = Array.isArray(obj.responses) ? obj.responses : [];

  // Ensure at least one doctor exists; if none, create a default doctor
  let doctors = await prisma.doctor.findMany();
  if(doctors.length === 0){
    const d = await prisma.doctor.create({ data: { firstName: 'Seed', lastName: 'Doctor', username: 'seed_doc', password: 'docpass', email: 'seed@local' } });
    doctors = [d];
  }

  for(const r of responses){
    const [first, ...rest] = String(r.name || 'Unknown').split(' ');
    const last = rest.join(' ') || '';
    // create patient
    const patient = await prisma.patient.create({ data: { firstName: first, lastName: last, username: `${first.toLowerCase()}_${Math.floor(Math.random()*10000)}`, password: 'patient123', email: `${first.toLowerCase()}@example.local` } });
    // pick a random doctor
    const doctor = doctors[Math.floor(Math.random()*doctors.length)];
    // create formResponse with formData containing message and submittedAt
    await prisma.formResponse.create({ data: { patientId: patient.id, doctorId: doctor.id, formData: { message: r.message } } });
  }

  console.log('Seeded', responses.length, 'responses into Prisma DB');
  await prisma.$disconnect();
}

main().catch(err=>{ console.error(err); process.exit(1); });
