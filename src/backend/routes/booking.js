import express from 'express';
import dotenv from 'dotenv';
import { google } from 'googleapis';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

dotenv.config();

const router = express.Router();

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const SLOT_MINUTES = 30;
const WORKDAY_START = process.env.BOOKING_WORKDAY_START || '09:00';
const WORKDAY_END = process.env.BOOKING_WORKDAY_END || '17:00';
const CALENDAR_TIMEZONE = process.env.GOOGLE_CALENDAR_TIMEZONE || 'Asia/Kolkata';

function parseMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function formatHHMM(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function toDate(dateStr, hhmm) {
  return new Date(`${dateStr}T${hhmm}:00`);
}

function overlaps(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}

function validateDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(`${dateStr}T00:00:00`);
  return !Number.isNaN(d.getTime());
}

function buildCalendarClient() {
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKeyRaw = process.env.GOOGLE_PRIVATE_KEY;

  if (!clientEmail || !privateKeyRaw) {
    return null;
  }

  const privateKey = privateKeyRaw.replace(/\\n/g, '\n');
  const subject = process.env.GOOGLE_IMPERSONATED_USER || undefined;

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
    subject
  });

  return google.calendar({ version: 'v3', auth });
}

async function getCoaches() {
  return prisma.sleepCoach.findMany({
    where: { isActive: true },
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      calendarId: true
    }
  });
}

function chooseLowestWorkload(coaches, coachLoadById) {
  const sorted = [...coaches].sort((a, b) => {
    const loadA = coachLoadById.get(a.id) || 0;
    const loadB = coachLoadById.get(b.id) || 0;
    if (loadA !== loadB) return loadA - loadB;
    return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
  });
  return sorted[0] || null;
}

async function getBusyByCalendar(calendar, coaches, timeMin, timeMax) {
  const result = await calendar.freebusy.query({
    requestBody: {
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      timeZone: CALENDAR_TIMEZONE,
      items: coaches.map(c => ({ id: c.calendarId }))
    }
  });

  return result.data.calendars || {};
}

function coachFreeForInterval(coach, busyByCalendar, startAt, endAt, localBookings) {
  const busyRanges = busyByCalendar[coach.calendarId]?.busy || [];
  const busyConflict = busyRanges.some(({ start, end }) => overlaps(startAt, endAt, new Date(start), new Date(end)));
  if (busyConflict) return false;

  const localConflict = localBookings.some(b => b.coachId === coach.id && overlaps(startAt, endAt, b.startAt, b.endAt));
  return !localConflict;
}

async function fetchDayBookings(dayStart, dayEnd) {
  return prisma.coachBooking.findMany({
    where: {
      status: 'booked',
      startAt: { lt: dayEnd },
      endAt: { gt: dayStart }
    },
    select: {
      coachId: true,
      startAt: true,
      endAt: true
    }
  });
}

router.get('/slots', async (req, res) => {
  try {
    const { date } = req.query;
    if (!date || !validateDate(date)) {
      return res.status(400).json({ success: false, message: 'Provide date as YYYY-MM-DD' });
    }

    const workdayStartMin = parseMinutes(WORKDAY_START);
    const workdayEndMin = parseMinutes(WORKDAY_END);
    if (workdayStartMin === null || workdayEndMin === null || workdayStartMin >= workdayEndMin) {
      return res.status(500).json({ success: false, message: 'Booking workday configuration is invalid' });
    }

    const coaches = await getCoaches();
    if (!coaches.length) {
      return res.json({ success: true, slots: [] });
    }

    const calendar = buildCalendarClient();
    if (!calendar) {
      return res.status(500).json({
        success: false,
        message: 'Google Calendar integration is not configured on the server'
      });
    }

    const dayStart = toDate(date, '00:00');
    const dayEnd = toDate(date, '23:59');

    const [busyByCalendar, dayBookings] = await Promise.all([
      getBusyByCalendar(calendar, coaches, dayStart, dayEnd),
      fetchDayBookings(dayStart, dayEnd)
    ]);

    const coachLoadById = new Map();
    dayBookings.forEach(b => {
      coachLoadById.set(b.coachId, (coachLoadById.get(b.coachId) || 0) + 1);
    });

    const now = new Date();
    const slots = [];

    for (let mins = workdayStartMin; mins + SLOT_MINUTES <= workdayEndMin; mins += SLOT_MINUTES) {
      const startTime = formatHHMM(mins);
      const endTime = formatHHMM(mins + SLOT_MINUTES);
      const startAt = toDate(date, startTime);
      const endAt = toDate(date, endTime);

      if (startAt <= now) {
        continue;
      }

      const availableCoaches = coaches.filter(c => coachFreeForInterval(c, busyByCalendar, startAt, endAt, dayBookings));
      if (!availableCoaches.length) {
        continue;
      }

      const recommendedCoach = chooseLowestWorkload(availableCoaches, coachLoadById);

      slots.push({
        startTime,
        endTime,
        label: `${startTime} - ${endTime}`,
        availableCoachCount: availableCoaches.length,
        assignedCoachPreview: recommendedCoach
          ? {
              id: recommendedCoach.id,
              name: `${recommendedCoach.firstName} ${recommendedCoach.lastName}`,
              currentLoad: coachLoadById.get(recommendedCoach.id) || 0
            }
          : null
      });
    }

    return res.json({ success: true, slots });
  } catch (error) {
    console.error('Error computing booking slots:', error);
    return res.status(500).json({ success: false, message: 'Failed to load slots' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { date, startTime, patientName, patientEmail, patientPhone, notes } = req.body;

    if (!date || !startTime || !patientName) {
      return res.status(400).json({ success: false, message: 'date, startTime and patientName are required' });
    }
    if (!validateDate(date) || !/^\d{2}:\d{2}$/.test(startTime)) {
      return res.status(400).json({ success: false, message: 'Invalid date or time format' });
    }

    const startMin = parseMinutes(startTime);
    const workdayStartMin = parseMinutes(WORKDAY_START);
    const workdayEndMin = parseMinutes(WORKDAY_END);
    if (startMin === null || startMin < workdayStartMin || startMin + SLOT_MINUTES > workdayEndMin) {
      return res.status(400).json({ success: false, message: 'Requested slot is outside working hours' });
    }

    const endTime = formatHHMM(startMin + SLOT_MINUTES);
    const startAt = toDate(date, startTime);
    const endAt = toDate(date, endTime);

    if (startAt <= new Date()) {
      return res.status(400).json({ success: false, message: 'Cannot book past time slots' });
    }

    const coaches = await getCoaches();
    if (!coaches.length) {
      return res.status(409).json({ success: false, message: 'No coaches are configured' });
    }

    const calendar = buildCalendarClient();
    if (!calendar) {
      return res.status(500).json({
        success: false,
        message: 'Google Calendar integration is not configured on the server'
      });
    }

    const dayStart = toDate(date, '00:00');
    const dayEnd = toDate(date, '23:59');

    const [busyByCalendar, dayBookings] = await Promise.all([
      getBusyByCalendar(calendar, coaches, dayStart, dayEnd),
      fetchDayBookings(dayStart, dayEnd)
    ]);

    const availableCoaches = coaches.filter(c => coachFreeForInterval(c, busyByCalendar, startAt, endAt, dayBookings));
    if (!availableCoaches.length) {
      return res.status(409).json({ success: false, message: 'No coach is free in this slot' });
    }

    const coachLoadById = new Map();
    dayBookings.forEach(b => {
      coachLoadById.set(b.coachId, (coachLoadById.get(b.coachId) || 0) + 1);
    });

    const chosenCoach = chooseLowestWorkload(availableCoaches, coachLoadById);

    const booking = await prisma.coachBooking.create({
      data: {
        coachId: chosenCoach.id,
        patientName: patientName.trim(),
        patientEmail: patientEmail?.trim() || null,
        patientPhone: patientPhone?.trim() || null,
        notes: notes?.trim() || null,
        startAt,
        endAt,
        status: 'booked'
      }
    });

    return res.status(201).json({
      success: true,
      booking: {
        id: booking.id,
        date,
        startTime,
        endTime,
        assignedCoach: {
          id: chosenCoach.id,
          name: `${chosenCoach.firstName} ${chosenCoach.lastName}`,
          email: chosenCoach.email
        }
      }
    });
  } catch (error) {
    if (error?.code === 'P2002') {
      return res.status(409).json({ success: false, message: 'Slot just got booked. Please choose another slot.' });
    }
    console.error('Error creating booking:', error);
    return res.status(500).json({ success: false, message: 'Failed to create booking' });
  }
});

export default router;
