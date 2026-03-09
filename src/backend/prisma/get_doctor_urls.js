import 'dotenv/config';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const doctors = await prisma.doctor.findMany({
    select: { id: true, firstName: true, lastName: true, status: true }
  });
  
  console.log('\n=== Doctor Test URLs ===\n');
  doctors.forEach(d => {
    console.log(`${d.firstName} ${d.lastName} (${d.status}):`);
    console.log(`http://localhost:5173/form?docId=${d.id}\n`);
  });
}

main().finally(() => prisma.$disconnect());
