import express from 'express';

const router = express.Router();

// This route attempts to use Prisma to read seeded form responses.
// We import @prisma/client dynamically so the server can still start
// even if Prisma client is not installed; it will return a helpful error.
router.get('/', async (req, res) => {
  // Prefer demo JSON if present (useful for local dev without a DB)
  try {
    const fs = await import('fs');
    const path = await import('path');
    const demoFile = path.resolve(process.cwd(), '..', 'dassprojsprint1', 'response-feed-demo', 'db.json');
    if (fs.existsSync(demoFile)) {
      const raw = fs.readFileSync(demoFile, 'utf8');
      const obj = JSON.parse(raw);
      const responses = Array.isArray(obj.responses) ? obj.responses : [];
      return res.json({ success: true, responses });
    }
  } catch (err) {
    console.warn('Demo JSON check failed:', err);
  }

  // If no demo JSON, try Prisma (DB)
  try {
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();

    // Adjust these include/field names to match your Prisma schema if needed.
    const docs = await prisma.formResponse.findMany({
      include: { patient: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const responses = docs.map((r) => ({
      id: r.id,
      name: r.patient ? `${r.patient.firstName || ''} ${r.patient.lastName || ''}`.trim() : 'Unknown',
      date: r.createdAt || (r.formData && r.formData.submittedAt) || r.date || null,
      message: typeof r.formData === 'object' ? JSON.stringify(r.formData) : String(r.formData),
    }));

    await prisma.$disconnect();
    return res.json({ success: true, responses });
  } catch (err) {
    console.error('Error fetching responses via Prisma:', err);
    res.status(500).json({
      success: false,
      message:
        'Failed to load responses. Either provide demo JSON (run `npm run generate:responses`) or ensure Prisma is configured and DB is seeded.',
    });
  }
});

export default router;
