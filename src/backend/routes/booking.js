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
const CALENDAR_TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET_MINUTES = 330;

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

function parseDateParts(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  if ([y, m, d].some(Number.isNaN)) return null;
  return { y, m, d };
}

// Treat input date/time as IST and convert to UTC Date for storage/comparison.
function istToUtcDate(dateStr, hhmm) {
  const parts = parseDateParts(dateStr);
  if (!parts) return null;
  const [h, min] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(min)) return null;

  const utcMs = Date.UTC(parts.y, parts.m - 1, parts.d, h, min) - IST_OFFSET_MINUTES * 60 * 1000;
  return new Date(utcMs);
}

function getIstDayUtcRange(dateStr) {
  const startUtc = istToUtcDate(dateStr, '00:00');
  if (!startUtc) return null;
  const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000);
  return { startUtc, endUtc };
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
    scopes: ['https://www.googleapis.com/auth/calendar'],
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

async function getLocalBookings(timeMin, timeMax) {
  return prisma.coachBooking.findMany({
    where: {
      status: { notIn: ['cancelled', 'failed'] },
      startAt: { lt: timeMax },
      endAt: { gt: timeMin }
    },
    select: {
      id: true,
      coachId: true,
      startAt: true,
      endAt: true
    }
  });
}

function sortCoachesByLoad(coaches, coachLoadById) {
  return [...coaches].sort((a, b) => {
    const loadA = coachLoadById.get(a.id) || 0;
    const loadB = coachLoadById.get(b.id) || 0;
    if (loadA !== loadB) return loadA - loadB;
    return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
  });
}

function isUniqueConstraintError(error) {
  return error && typeof error === 'object' && error.code === 'P2002';
}

async function reserveCoachSlot({ coaches, coachLoadById, localBookings, startAt, endAt, patientName, patientEmail, patientPhone, notes, doctorId, clinicId }) {
  const ordered = sortCoachesByLoad(coaches, coachLoadById);

  for (const coach of ordered) {
    const localConflict = localBookings.some(b => b.coachId === coach.id && overlaps(startAt, endAt, b.startAt, b.endAt));
    if (localConflict) {
      continue;
    }

    try {
      const booking = await prisma.coachBooking.create({
        data: {
          coachId: coach.id,
          patientName: patientName.trim(),
          patientEmail: patientEmail?.trim() || null,
          patientPhone: patientPhone?.trim() || null,
          notes: notes?.trim() || null,
          startAt,
          endAt,
          status: 'booked',
          doctorId: doctorId || null,
          clinicId: clinicId || null
        }
      });

      return { booking, coach };
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        continue;
      }
      throw error;
    }
  }

  return { booking: null, coach: null };
}

function coachFreeForInterval(coach, busyByCalendar, startAt, endAt, localBookings) {
  const busyRanges = busyByCalendar[coach.calendarId]?.busy || [];
  const busyConflict = busyRanges.some(({ start, end }) => overlaps(startAt, endAt, new Date(start), new Date(end)));
  if (busyConflict) return false;

  const localConflict = localBookings.some(b => b.coachId === coach.id && overlaps(startAt, endAt, b.startAt, b.endAt));
  return !localConflict;
}

function extractMeetDetails(eventData) {
  const conference = eventData?.conferenceData || null;
  const meetEntry = conference?.entryPoints?.find(ep => ep.entryPointType === 'video') || null;
  const meetLink = meetEntry?.uri || eventData?.hangoutLink || null;
  const meetCode = meetEntry?.meetingCode || conference?.conferenceId || null;
  const conferenceStatus = conference?.createRequest?.status?.statusCode || null;
  const conferenceErrorType = conference?.createRequest?.status?.errorType || null;

  return {
    meetLink,
    meetCode,
    conferenceStatus,
    conferenceErrorType
  };
}

async function waitForMeetProvision(calendar, calendarId, eventId) {
  const maxAttempts = 6;
  const delayMs = 800;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const eventResp = await calendar.events.get({
      calendarId,
      eventId,
      conferenceDataVersion: 1
    });

    const details = extractMeetDetails(eventResp.data);
    if (details.meetLink || details.meetCode) {
      return details;
    }

    // Google may return pending while conference data is being provisioned.
    if (details.conferenceStatus === 'failure') {
      return details;
    }

    if (attempt < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }

  return {
    meetLink: null,
    meetCode: null,
    conferenceStatus: 'timeout',
    conferenceErrorType: null
  };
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

    const dayRange = getIstDayUtcRange(date);
    if (!dayRange) {
      return res.status(400).json({ success: false, message: 'Invalid date' });
    }
    const dayStart = dayRange.startUtc;
    const dayEnd = dayRange.endUtc;

    const busyByCalendar = await getBusyByCalendar(calendar, coaches, dayStart, dayEnd);
    const localBookings = await getLocalBookings(dayStart, dayEnd);

    const coachLoadById = new Map();
    coaches.forEach(c => {
      const busyCount = (busyByCalendar[c.calendarId]?.busy || []).length;
      coachLoadById.set(c.id, busyCount);
    });

    const now = new Date();
    const slots = [];

    for (let mins = workdayStartMin; mins + SLOT_MINUTES <= workdayEndMin; mins += SLOT_MINUTES) {
      const startTime = formatHHMM(mins);
      const endTime = formatHHMM(mins + SLOT_MINUTES);
      const startAt = istToUtcDate(date, startTime);
      const endAt = istToUtcDate(date, endTime);

      if (!startAt || !endAt) {
        continue;
      }

      if (startAt <= now) {
        continue;
      }

      const availableCoaches = coaches.filter(c => coachFreeForInterval(c, busyByCalendar, startAt, endAt, localBookings));
      if (!availableCoaches.length) {
        continue;
      }

      const recommendedCoach = chooseLowestWorkload(availableCoaches, coachLoadById);

      slots.push({
        startTime,
        endTime,
        label: `${startTime} - ${endTime}`,
        availableCoachCount: availableCoaches.length,
        remainingCapacity: availableCoaches.length,
        timezone: CALENDAR_TIMEZONE,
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
    const { date, startTime, patientName, patientEmail, patientPhone, notes, doctorId, clinicId } = req.body;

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
    const startAt = istToUtcDate(date, startTime);
    const endAt = istToUtcDate(date, endTime);

    if (!startAt || !endAt) {
      return res.status(400).json({ success: false, message: 'Invalid IST date/time' });
    }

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

    const dayRange = getIstDayUtcRange(date);
    if (!dayRange) {
      return res.status(400).json({ success: false, message: 'Invalid date' });
    }
    const dayStart = dayRange.startUtc;
    const dayEnd = dayRange.endUtc;

    const busyByCalendar = await getBusyByCalendar(calendar, coaches, dayStart, dayEnd);
    const localBookings = await getLocalBookings(dayStart, dayEnd);

    const availableCoaches = coaches.filter(c => coachFreeForInterval(c, busyByCalendar, startAt, endAt, localBookings));
    if (!availableCoaches.length) {
      return res.status(409).json({ success: false, message: 'No coach is free in this slot' });
    }

    const coachLoadById = new Map();
    coaches.forEach(c => {
      const busyCount = (busyByCalendar[c.calendarId]?.busy || []).length;
      coachLoadById.set(c.id, busyCount);
    });

    const reserved = await reserveCoachSlot({
      coaches: availableCoaches,
      coachLoadById,
      localBookings,
      startAt,
      endAt,
      patientName,
      patientEmail,
      patientPhone,
      notes,
      doctorId,
      clinicId
    });

    if (!reserved.booking || !reserved.coach) {
      return res.status(409).json({
        success: false,
        message: 'This slot was just taken. Please refresh and select another slot.'
      });
    }

    const chosenCoach = reserved.coach;

    // Re-check coach busy status just before event creation to reduce race risk
    // with external/manual calendar edits.
    const singleBusy = await getBusyByCalendar(calendar, [chosenCoach], startAt, endAt);
    const stillFreeInCalendar = coachFreeForInterval(chosenCoach, singleBusy, startAt, endAt, []);
    if (!stillFreeInCalendar) {
      await prisma.coachBooking.delete({ where: { id: reserved.booking.id } });
      return res.status(409).json({
        success: false,
        message: 'Selected slot is no longer available. Please refresh and try another slot.'
      });
    }

    let createdEvent;
    try {
      const conferenceRequestId = `sleepalfa-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

      createdEvent = await calendar.events.insert({
        calendarId: chosenCoach.calendarId,
        conferenceDataVersion: 1,
        sendUpdates: 'none',
        requestBody: {
          summary: `Sleep Coach Session - ${patientName.trim()}`,
          description: [
            `Patient Name: ${patientName.trim()}`,
            `Patient Email: ${patientEmail?.trim() || '-'}`,
            `Patient Phone: ${patientPhone?.trim() || '-'}`,
            `Notes: ${notes?.trim() || '-'}`
          ].join('\n'),
          start: {
            dateTime: startAt.toISOString(),
            timeZone: CALENDAR_TIMEZONE
          },
          end: {
            dateTime: endAt.toISOString(),
            timeZone: CALENDAR_TIMEZONE
          },
          conferenceData: {
            createRequest: {
              requestId: conferenceRequestId
            }
          }
        }
      });
    } catch (calendarError) {
      // Release reserved capacity if calendar sync fails.
      await prisma.coachBooking.delete({ where: { id: reserved.booking.id } });
      console.error('Calendar insertion failed, booking rolled back:', calendarError);
      return res.status(500).json({ success: false, message: 'Failed to confirm booking with calendar. Please retry.' });
    }

    let { meetLink, meetCode, conferenceStatus, conferenceErrorType } = extractMeetDetails(createdEvent.data);

    if (!meetLink && !meetCode) {
      try {
        const provisioned = await waitForMeetProvision(calendar, chosenCoach.calendarId, createdEvent.data.id);
        meetLink = provisioned.meetLink;
        meetCode = provisioned.meetCode;
        conferenceStatus = provisioned.conferenceStatus;
        conferenceErrorType = provisioned.conferenceErrorType;
      } catch (conferencePollError) {
        console.warn('Meet polling failed:', conferencePollError?.message || conferencePollError);
      }
    }

    console.log('[BOOKING_MEET_CREATED]', {
      bookingId: reserved.booking.id,
      eventId: createdEvent.data.id,
      coachId: chosenCoach.id,
      slot: `${date} ${startTime}-${endTime} ${CALENDAR_TIMEZONE}`,
      conferenceStatus,
      conferenceErrorType,
      meetCode,
      meetLink
    });

    if (!meetLink && !meetCode) {
      console.warn('[BOOKING_MEET_MISSING]', {
        eventId: createdEvent.data.id,
        calendarId: chosenCoach.calendarId,
        hint: 'Conference creation may be disallowed for this calendar/account or still pending.'
      });
    }

    return res.status(201).json({
      success: true,
      booking: {
        id: reserved.booking.id,
        date,
        startTime,
        endTime,
        calendarEventLink: createdEvent.data.htmlLink || null,
        meetingId: meetCode,
        meetingLink: meetLink,
        meetingStatus: conferenceStatus || (meetLink ? 'success' : 'unavailable'),
        timezone: CALENDAR_TIMEZONE,
        assignedCoach: {
          id: chosenCoach.id,
          name: `${chosenCoach.firstName} ${chosenCoach.lastName}`,
          email: chosenCoach.email
        }
      }
    });
  } catch (error) {
    console.error('Error creating booking:', error);
    return res.status(500).json({ success: false, message: 'Failed to create booking' });
  }
});

export default router;
