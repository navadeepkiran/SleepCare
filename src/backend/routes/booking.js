import express from 'express';
import dotenv from 'dotenv';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

dotenv.config();

const router = express.Router();

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// ─── Constants ───────────────────────────────────────────────────────────────
const SLOT_MINUTES = 30;
const WORKDAY_START = process.env.BOOKING_WORKDAY_START || '09:00';
const WORKDAY_END = process.env.BOOKING_WORKDAY_END || '17:00';
const CALENDAR_TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET_MINUTES = 330;
const CALCOM_API_BASE = process.env.CALCOM_API_BASE || 'https://api.cal.com';
const SCHEDULE_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// ─── Date / time helpers (IST face-value storage) ────────────────────────────
//
// All times in CoachBooking are stored as IST "face values":
//   09:00 IST is stored as 2026-04-20T09:00:00.000Z in the DB
//   (not converted to 2026-04-20T03:30:00Z UTC)
// This keeps all slot comparisons in the same IST space without timezone math.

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

function parseDateParts(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  if ([y, m, d].some(Number.isNaN)) return null;
  return { y, m, d };
}

/**
 * Build an IST face-value Date for storage.
 * e.g. istFaceDate('2026-04-20', '09:00')  →  Date representing 2026-04-20T09:00:00.000Z
 * (The DB sees "09:00" in the timestamp, matching what the user sees in IST.)
 */
function istFaceDate(dateStr, hhmm) {
  const parts = parseDateParts(dateStr);
  if (!parts) return null;
  const [h, min] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(min)) return null;
  // Store the IST clock value directly as a UTC timestamp (no offset subtraction)
  return new Date(Date.UTC(parts.y, parts.m - 1, parts.d, h, min));
}

/**
 * Convert IST face-value Date back to real UTC for external API calls (e.g. cal.com).
 * IST face value: 09:00 stored as 2026-04-17T09:00:00.000Z
 * Real UTC:       2026-04-17T03:30:00.000Z  (09:00 IST - 5:30)
 * This is the INVERSE of istFaceDate().
 */
function istFaceToRealUtc(istFaceDate) {
  return new Date(istFaceDate.getTime() - IST_OFFSET_MINUTES * 60 * 1000);
}

/**
 * Current time expressed as an IST face value.
 * e.g. if UTC now = 2026-04-20T03:30:00Z (= 09:00 IST),
 *      nowIST()   = new Date('2026-04-20T09:00:00Z')
 * This keeps comparisons consistent with IST face-value stored times.
 */
function nowIST() {
  return new Date(Date.now() + IST_OFFSET_MINUTES * 60 * 1000);
}

function istDateKey(dateObj) {
  return dateObj.toISOString().slice(0, 10);
}

/** IST face-value midnight → IST face-value midnight+24h for a given date string. */
function getIstDayRange(dateStr) {
  const startIST = istFaceDate(dateStr, '00:00');
  if (!startIST) return null;
  const endIST = new Date(startIST.getTime() + 24 * 60 * 60 * 1000);
  return { startIST, endIST };
}

function overlaps(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}

function validateDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(`${dateStr}T00:00:00`);
  return !Number.isNaN(d.getTime());
}

// Map JS day index (0=Sun) to cal.com schedule day names
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ─── Schedule cache helpers ───────────────────────────────────────────────────

/**
 * Determine if a coach's cached schedule allows work on a given IST date
 * at the given HHMM interval.
 * scheduleCache shape (from cal.com GET /v2/schedules):
 *   { availability: [{ days: string[], startTime: "HH:MM", endTime: "HH:MM" }], overrides: [...], timeZone: string }
 */
function coachAvailableFromCache(coach, dateStr, startHHMM, endHHMM) {
  const cache = coach.scheduleCache;
  if (!cache) return false; // no cache = treat as unavailable until refreshed

  const dateObj = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dateObj.getTime())) return false;
  const dayName = DAY_NAMES[dateObj.getDay()];

  const startMin = parseMinutes(startHHMM);
  const endMin = parseMinutes(endHHMM);
  if (startMin === null || endMin === null) return false;

  // ── Date-specific overrides (hour changes & unavailable days) ────────────────
  const overrides = cache.overrides || [];
  const override = overrides.find(o => o.date === dateStr);
  if (override) {
    const ovStart = parseMinutes(override.startTime);
    const ovEnd = parseMinutes(override.endTime);
    if (ovStart === null || ovEnd === null) return false;
    return startMin >= ovStart && endMin <= ovEnd;
  }

  // ── Regular weekly availability ───────────────────────────────────────────────
  const availability = cache.availability || [];
  return availability.some(block => {
    if (!block.days.includes(dayName)) return false;
    const blockStart = parseMinutes(block.startTime);
    const blockEnd = parseMinutes(block.endTime);
    if (blockStart === null || blockEnd === null) return false;
    return startMin >= blockStart && endMin <= blockEnd;
  });
}

// ─── DB helpers ──────────────────────────────────────────────────────────────

async function getCoaches() {
  return prisma.sleepCoach.findMany({
    where: { isActive: true },
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      calApiKey: true,
      calEventTypeId: true,
      scheduleCache: true,
      scheduleUpdatedAt: true,
      totalBookings: true
    }
  });
}

async function getLocalBookings(startIST, endIST) {
  return prisma.coachBooking.findMany({
    where: {
      status: { notIn: ['cancelled'] },
      startAt: { lt: endIST },
      endAt:   { gt: startIST }
    },
    select: { id: true, coachId: true, startAt: true, endAt: true }
  });
}

function isUniqueConstraintError(error) {
  return error && typeof error === 'object' && error.code === 'P2002';
}

/**
 * Build coach load maps:
 * - bookingDateLoadMap: active bookings on selected booking date
 * - futureLoadMap: active upcoming bookings from now
 */
async function getCoachLoadMaps(coachIds, bookingDayRange, fromTime = nowIST()) {
  if (!coachIds?.length) return new Map();

  const rows = await prisma.coachBooking.findMany({
    where: {
      coachId: { in: coachIds },
      status: { notIn: ['cancelled'] },
      startAt: { gte: fromTime }
    },
    select: { coachId: true, startAt: true }
  });

  const futureLoadMap = new Map();
  const bookingDateLoadMap = new Map();

  for (const row of rows) {
    futureLoadMap.set(row.coachId, (futureLoadMap.get(row.coachId) || 0) + 1);
    if (
      bookingDayRange &&
      row.startAt >= bookingDayRange.startIST &&
      row.startAt < bookingDayRange.endIST
    ) {
      bookingDateLoadMap.set(row.coachId, (bookingDateLoadMap.get(row.coachId) || 0) + 1);
    }
  }

  return { bookingDateLoadMap, futureLoadMap };
}

// ─── Cal.com schedule refresh ─────────────────────────────────────────────────

/**
 * Fetch the coach's default schedule from cal.com and update DB cache.
 * Returns the updated scheduleCache object, or null on failure.
 */
async function refreshCoachSchedule(coach) {
  try {
    // Fetch schedule (working hours + overrides)
    const schedResp = await fetch(`${CALCOM_API_BASE}/v2/schedules`, {
      headers: {
        'Authorization': `Bearer ${coach.calApiKey}`,
        'cal-api-version': '2024-06-11'
      }
    });

    if (!schedResp.ok) {
      console.warn(`[scheduleRefresh] cal.com returned ${schedResp.status} for coach ${coach.id}`);
      return null;
    }

    const body = await schedResp.json();
    const schedules = body.data || [];
    const defaultSchedule = schedules.find(s => s.isDefault) || schedules[0] || null;

    if (!defaultSchedule) {
      console.warn(`[scheduleRefresh] No schedules found for coach ${coach.id}`);
      return null;
    }

    const cachePayload = {
      availability: defaultSchedule.availability || [],
      overrides: defaultSchedule.overrides || [],
      timeZone: defaultSchedule.timeZone || CALENDAR_TIMEZONE
    };

    await prisma.sleepCoach.update({
      where: { id: coach.id },
      data: { scheduleCache: cachePayload, scheduleUpdatedAt: new Date() }
    });

    console.log(`[scheduleRefresh] Updated schedule cache for coach ${coach.id}`);

    return cachePayload;
  } catch (err) {
    console.error(`[scheduleRefresh] Error refreshing schedule for coach ${coach.id}:`, err?.message || err);
    return null;
  }
}

/**
 * Ensure the coach's schedule cache is fresh (< 24 h old).
 * Returns the (possibly refreshed) coach object with updated scheduleCache.
 */
async function ensureFreshSchedule(coach) {
  const cacheAge = coach.scheduleUpdatedAt
    ? Date.now() - new Date(coach.scheduleUpdatedAt).getTime()
    : Infinity;

  if (cacheAge > SCHEDULE_CACHE_TTL_MS) {
    const freshCache = await refreshCoachSchedule(coach);
    if (freshCache) {
      return { ...coach, scheduleCache: freshCache };
    }
  }
  return coach;
}

// ─── Cal.com booking creation ─────────────────────────────────────────────────

async function createCalBooking(coach, startAtISO, patientName, patientEmail) {
  console.log(`[cal.com] Creating booking: eventTypeId=${coach.calEventTypeId} start=${startAtISO} (IST = ${new Date(new Date(startAtISO).getTime() + IST_OFFSET_MINUTES * 60000).toISOString().replace('T', ' ').slice(0, 19)} IST)`);
  const resp = await fetch(`${CALCOM_API_BASE}/v2/bookings`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${coach.calApiKey}`,
      'cal-api-version': '2026-02-25',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      eventTypeId: coach.calEventTypeId,
      start: startAtISO,
      attendee: {
        name: patientName,
        email: patientEmail || 'noreply@sleepalfa.com',
        timeZone: CALENDAR_TIMEZONE
      }
    })
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`cal.com booking failed (${resp.status}): ${errText}`);
  }

  const body = await resp.json();
  const booking = body.data || body;
  return {
    uid: booking.uid || null,
    meetingUrl: booking.meetingUrl || booking.videoCallUrl || null
  };
}

// ─── Load balancing helpers ───────────────────────────────────────────────────

function sortCoachesByLoad(coaches, bookingDateLoadMap = new Map(), futureLoadMap = new Map()) {
  return [...coaches].sort((a, b) => {
    const dateLoadA = bookingDateLoadMap.get(a.id) || 0;
    const dateLoadB = bookingDateLoadMap.get(b.id) || 0;
    if (dateLoadA !== dateLoadB) return dateLoadA - dateLoadB;

    const futureLoadA = futureLoadMap.get(a.id) || 0;
    const futureLoadB = futureLoadMap.get(b.id) || 0;
    if (futureLoadA !== futureLoadB) return futureLoadA - futureLoadB;

    return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
  });
}

async function reserveCoachSlot({ coaches, bookingDateLoadMap, futureLoadMap, localBookings, startAt, endAt, patientName, patientEmail, patientPhone, notes, doctorId, clinicId }) {
  const ordered = sortCoachesByLoad(coaches, bookingDateLoadMap, futureLoadMap);

  for (const coach of ordered) {
    const localConflict = localBookings.some(b =>
      b.coachId === coach.id && overlaps(startAt, endAt, b.startAt, b.endAt)
    );
    if (localConflict) continue;

    try {
      const baseData = {
        coachId: coach.id,
        patientName: patientName.trim(),
        patientEmail: patientEmail?.trim() || null,
        patientPhone: patientPhone?.trim() || null,
        notes: notes?.trim() || null,
        startAt,
        endAt,
        status: 'booked'
      };

      const bookingData = {
        ...baseData,
        ...(doctorId ? { doctorId } : {}),
        ...(clinicId ? { clinicId } : {})
      };

      let booking;
      try {
        booking = await prisma.coachBooking.create({ data: bookingData });
      } catch (createError) {
        // Backward-compatibility: if DB schema is missing optional consent linkage columns,
        // retry without them so booking flow remains functional.
        if (createError?.code === 'P2022' && (doctorId || clinicId)) {
          booking = await prisma.coachBooking.create({ data: baseData });
        } else {
          throw createError;
        }
      }

      return { booking, coach };
    } catch (error) {
      if (isUniqueConstraintError(error)) continue;
      throw error;
    }
  }

  return { booking: null, coach: null };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * GET /api/booking/slots?date=YYYY-MM-DD
 * Returns available 30-min slots for the given IST date.
 * Availability is computed from each coach's cached cal.com schedule + local bookings.
 * No live cal.com API call is made (unless schedule cache is stale >24h).
 */
router.get('/slots', async (req, res) => {
  try {
    const { date } = req.query;
    if (!date || !validateDate(date)) {
      return res.status(400).json({ success: false, message: 'Provide date as YYYY-MM-DD' });
    }

    const todayIST = istDateKey(nowIST());
    if (date === todayIST) {
      return res.status(400).json({ success: false, message: 'Same-day booking is not allowed. Please choose a future date.' });
    }

    const workdayStartMin = parseMinutes(WORKDAY_START);
    const workdayEndMin = parseMinutes(WORKDAY_END);
    if (workdayStartMin === null || workdayEndMin === null || workdayStartMin >= workdayEndMin) {
      return res.status(500).json({ success: false, message: 'Booking workday configuration is invalid' });
    }

    let coaches = await getCoaches();
    if (!coaches.length) {
      return res.json({ success: true, slots: [] });
    }

    // Ensure all coaches have a fresh schedule cache (auto-refresh if stale)
    coaches = await Promise.all(coaches.map(c => ensureFreshSchedule(c)));

    const coachIds = coaches.map(c => c.id);
    const dayRange = getIstDayRange(date);
    if (!dayRange) {
      return res.status(400).json({ success: false, message: 'Invalid date' });
    }

    const now = nowIST();
    const { bookingDateLoadMap, futureLoadMap } = await getCoachLoadMaps(coachIds, dayRange, now);

    const localBookings = await getLocalBookings(dayRange.startIST, dayRange.endIST);
    const slots = [];

    for (let mins = workdayStartMin; mins + SLOT_MINUTES <= workdayEndMin; mins += SLOT_MINUTES) {
      const startHHMM = formatHHMM(mins);
      const endHHMM = formatHHMM(mins + SLOT_MINUTES);
      const startAt = istFaceDate(date, startHHMM);
      const endAt   = istFaceDate(date, endHHMM);

      if (!startAt || !endAt) continue;
      if (startAt <= now) continue;

      // A coach is available if: (1) within their cal.com working hours AND (2) no local booking conflict
      const availableCoaches = coaches.filter(coach => {
        if (!coachAvailableFromCache(coach, date, startHHMM, endHHMM)) return false;
        return !localBookings.some(b =>
          b.coachId === coach.id && overlaps(startAt, endAt, b.startAt, b.endAt)
        );
      });

      if (!availableCoaches.length) continue;

      const sortedAvailable = sortCoachesByLoad(availableCoaches, bookingDateLoadMap, futureLoadMap);
      const recommendedCoach = sortedAvailable[0];

      slots.push({
        startTime: startHHMM,
        endTime: endHHMM,
        label: `${startHHMM} - ${endHHMM}`,
        availableCoachCount: availableCoaches.length,
        remainingCapacity: availableCoaches.length,
        timezone: CALENDAR_TIMEZONE,
        assignedCoachPreview: recommendedCoach
          ? {
              id: recommendedCoach.id,
              name: `${recommendedCoach.firstName} ${recommendedCoach.lastName}`,
              currentLoad: bookingDateLoadMap.get(recommendedCoach.id) || 0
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

/**
 * POST /api/booking
 * Creates a booking with the least-loaded available coach.
 * 1. Reserves a CoachBooking row in our DB
 * 2. Creates the booking on cal.com via POST /v2/bookings
 * 3. Rolls back DB row on cal.com failure
 */
router.post('/', async (req, res) => {
  try {
    const { date, startTime, patientName, patientEmail, patientPhone, notes, doctorId, clinicId } = req.body;

    const todayIST = istDateKey(nowIST());
    if (date === todayIST) {
      return res.status(400).json({ success: false, message: 'Same-day booking is not allowed. Please choose a future date.' });
    }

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
    const startAt = istFaceDate(date, startTime);
    const endAt   = istFaceDate(date, endTime);

    if (!startAt || !endAt) {
      return res.status(400).json({ success: false, message: 'Invalid IST date/time' });
    }
    if (startAt <= nowIST()) {
      return res.status(400).json({ success: false, message: 'Cannot book past time slots' });
    }

    let coaches = await getCoaches();
    if (!coaches.length) {
      return res.status(409).json({ success: false, message: 'No coaches are configured' });
    }

    // Ensure fresh schedule caches
    coaches = await Promise.all(coaches.map(c => ensureFreshSchedule(c)));

    const coachIds = coaches.map(c => c.id);
    const dayRange = getIstDayRange(date);
    if (!dayRange) {
      return res.status(400).json({ success: false, message: 'Invalid date' });
    }

    const { bookingDateLoadMap, futureLoadMap } = await getCoachLoadMaps(coachIds, dayRange, nowIST());

    const localBookings = await getLocalBookings(dayRange.startIST, dayRange.endIST);

    // Filter to coaches available for this specific slot
    const availableCoaches = coaches.filter(coach => {
      if (!coachAvailableFromCache(coach, date, startTime, endTime)) return false;
      return !localBookings.some(b =>
        b.coachId === coach.id && overlaps(startAt, endAt, b.startAt, b.endAt)
      );
    });

    if (!availableCoaches.length) {
      return res.status(409).json({ success: false, message: 'No coach is free in this slot' });
    }

    // Reserve the DB slot with the least-loaded coach
    const reserved = await reserveCoachSlot({
      coaches: availableCoaches,
      bookingDateLoadMap,
      futureLoadMap,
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

    // Create the booking on cal.com
    let calBooking;
    try {
      calBooking = await createCalBooking(
        chosenCoach,
        istFaceToRealUtc(startAt).toISOString(), // convert IST face-value → real UTC for cal.com
        patientName.trim(),
        patientEmail?.trim() || null
      );
    } catch (calError) {
      // Roll back our reserved DB slot if cal.com fails
      await prisma.coachBooking.delete({ where: { id: reserved.booking.id } });
      console.error('cal.com booking failed, DB row rolled back:', calError?.message || calError);
      return res.status(500).json({
        success: false,
        message: 'Failed to confirm booking with cal.com. Please retry.'
      });
    }

    // Update DB row with cal.com UID and increment workload counter
    await Promise.all([
      prisma.coachBooking.update({
        where: { id: reserved.booking.id },
        data: { calBookingUid: calBooking.uid || null }
      }),
      prisma.sleepCoach.update({
        where: { id: chosenCoach.id },
        data: { totalBookings: { increment: 1 } }
      })
    ]);

    console.log('[BOOKING_CREATED]', {
      bookingId: reserved.booking.id,
      calBookingUid: calBooking.uid,
      coachId: chosenCoach.id,
      slot: `${date} ${startTime}-${endTime} ${CALENDAR_TIMEZONE}`,
      meetingUrl: calBooking.meetingUrl
    });

    return res.status(201).json({
      success: true,
      booking: {
        id: reserved.booking.id,
        date,
        startTime,
        endTime,
        calBookingUid: calBooking.uid,
        meetingLink: calBooking.meetingUrl,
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
