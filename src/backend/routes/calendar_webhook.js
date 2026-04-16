/**
 * calendar_webhook.js
 *
 * Handles incoming webhooks from cal.com.
 * Mounted at: POST /api/webhook/calcom
 *
 * Triggers handled:
 *   BOOKING_CREATED    → create a local CoachBooking row (status="external") if not already tracked
 *   BOOKING_CANCELLED  → mark local CoachBooking as "cancelled"
 *   BOOKING_RESCHEDULED→ update startAt / endAt on local row (times stored as IST face values)
 *   OOO_CREATED        → coach marked OOO on cal.com → immediately re-fetch + cache their schedule
 *
 * Schedule sync strategy:
 *   1. On coach ADD    → schedule fetched once by admin.js and cached in DB (scheduleCache).
 *   2. OOO_CREATED     → webhook fires here → schedule re-fetched (immediate update).
 *   3. Stale TTL       → booking.js auto-refreshes caches older than 24 h when patient loads slots.
 *   4. Manual refresh  → admin can click "Refresh Schedule" → POST /api/admin/sleep-coaches/:id/refresh-schedule
 */

import express from 'express';
import crypto from 'crypto';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const CALCOM_WEBHOOK_SECRET = process.env.CALCOM_WEBHOOK_SECRET || '';
const CALCOM_API_BASE = process.env.CALCOM_API_BASE || 'https://api.cal.com';

// IST offset used when converting UTC times from cal.com to IST face values for storage
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000; // 5h 30m in milliseconds

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Verify the HMAC-SHA256 signature on every incoming cal.com webhook.
 * Header: X-Cal-Signature-256  →  "sha256=<hex>"
 * Skips verification if CALCOM_WEBHOOK_SECRET is not set (safe for local dev).
 */
function verifyCalcomSignature(req) {
    if (!CALCOM_WEBHOOK_SECRET) return true;
    const signature = req.headers['x-cal-signature-256'] || '';
    const rawBody = req.rawBody || JSON.stringify(req.body);
    const expected = `sha256=${crypto
        .createHmac('sha256', CALCOM_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex')}`;
    try {
        return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    } catch {
        return false; // differing-length strings
    }
}

/**
 * Convert a UTC ISO string from cal.com into an IST "face value" Date.
 * e.g.  "2026-04-20T03:30:00Z"  (03:30 UTC = 09:00 IST)
 *   →  new Date representing 2026-04-20T09:00:00Z in JS memory
 *      (stored this way so DB timestamps read as IST without conversion)
 */
function utcToIstFace(isoString) {
    if (!isoString) return null;
    const utcMs = new Date(isoString).getTime();
    if (Number.isNaN(utcMs)) return null;
    return new Date(utcMs + IST_OFFSET_MS);
}

/**
 * Re-fetch the coach's default schedule from cal.com and update the DB cache.
 * Called when OOO_CREATED fires.
 */
async function refreshCoachScheduleCache(coach) {
    try {
        // Fetch schedule
        const schedResp = await fetch(`${CALCOM_API_BASE}/v2/schedules`, {
            headers: {
                'Authorization': `Bearer ${coach.calApiKey}`,
                'cal-api-version': '2024-06-11'
            }
        });
        if (!schedResp.ok) {
            console.warn(`[calcom-webhook] Schedule refresh HTTP ${schedResp.status} for coach ${coach.id}`);
            return;
        }
        const body = await schedResp.json();
        const schedules = body.data || [];
        const defaultSchedule = schedules.find(s => s.isDefault) || schedules[0] || null;
        if (!defaultSchedule) {
            console.warn(`[calcom-webhook] No schedules found for coach ${coach.id}`);
            return;
        }

        // Also fetch OOO entries so slots during OOO are immediately blocked
        let oooEntries = [];
        try {
            const oooResp = await fetch(`${CALCOM_API_BASE}/v2/ooo`, {
                headers: {
                    'Authorization': `Bearer ${coach.calApiKey}`,
                    'cal-api-version': '2024-09-23'
                }
            });
            if (oooResp.ok) {
                const oooBody = await oooResp.json();
                const now = new Date().toISOString();
                oooEntries = (oooBody.data || []).filter(o => o.end > now).map(o => ({
                    start: o.start,
                    end: o.end,
                    reason: o.reason || ''
                }));
            }
        } catch (oooErr) {
            console.warn(`[calcom-webhook] OOO fetch failed for coach ${coach.id}:`, oooErr?.message);
        }

        const cachePayload = {
            availability: defaultSchedule.availability || [],
            overrides: defaultSchedule.overrides || [],
            timeZone: defaultSchedule.timeZone || 'Asia/Kolkata',
            oooEntries
        };
        await prisma.sleepCoach.update({
            where: { id: coach.id },
            data: { scheduleCache: cachePayload, scheduleUpdatedAt: new Date() }
        });
        console.log(`[calcom-webhook] ✅ Schedule + OOO cache refreshed for coach ${coach.id} (${coach.email}). Active OOO: ${oooEntries.length}`);
    } catch (err) {
        console.warn(`[calcom-webhook] Schedule refresh error for coach ${coach.id}:`, err?.message || err);
    }
}

// ─── Webhook Handler ──────────────────────────────────────────────────────────

/**
 * POST /api/webhook/calcom
 *
 * cal.com expects a fast 200 response. We reply immediately, then process async.
 */
router.post('/calcom', async (req, res) => {
    // Reply immediately so cal.com doesn't time out and retry
    res.status(200).json({ success: true });

    try {
        if (!verifyCalcomSignature(req)) {
            console.warn('[calcom-webhook] ❌ Invalid HMAC signature — payload ignored');
            return;
        }

        const payload = req.body;
        const triggerEvent = payload.triggerEvent || payload.type || '';

        console.log(`[calcom-webhook] 📥 ${triggerEvent}`);

        // ── OOO_CREATED ───────────────────────────────────────────────────────
        // A coach set themselves as out-of-office → their schedule changed.
        // Re-fetch + save the updated schedule immediately.
        if (triggerEvent === 'OOO_CREATED') {
            const organizerEmail =
                payload.payload?.organizer?.email ||
                payload.organizer?.email ||
                null;

            if (organizerEmail) {
                const coach = await prisma.sleepCoach.findFirst({
                    where: { email: organizerEmail, isActive: true }
                });
                if (coach) {
                    await refreshCoachScheduleCache(coach);
                } else {
                    console.log(`[calcom-webhook] OOO_CREATED: no active coach for email ${organizerEmail}`);
                }
            }
            return;
        }

        // ── Extract shared booking fields ─────────────────────────────────────
        const bookingPayload = payload.payload || payload;

        const calBookingUid = bookingPayload.uid || bookingPayload.bookingUid || null;
        const eventTypeId   = bookingPayload.eventTypeId || bookingPayload.event_type_id || null;

        // cal.com sends times as UTC ISO strings → convert to IST face values for storage
        const startAt = utcToIstFace(bookingPayload.startTime || bookingPayload.start);
        const endAt   = utcToIstFace(bookingPayload.endTime   || bookingPayload.end);

        const attendeeName  = bookingPayload.attendees?.[0]?.name  || bookingPayload.attendee?.name  || 'Unknown';
        const attendeeEmail = bookingPayload.attendees?.[0]?.email || bookingPayload.attendee?.email || null;

        if (!calBookingUid) {
            console.warn('[calcom-webhook] No booking UID in payload — skipped');
            return;
        }

        // ── BOOKING_CREATED ───────────────────────────────────────────────────
        // A booking was made directly via the coach's cal.com page (not through our app).
        // We track it locally so it blocks the slot from being double-booked.
        if (triggerEvent === 'BOOKING_CREATED') {
            const coach = eventTypeId
                ? await prisma.sleepCoach.findFirst({
                    where: { calEventTypeId: Number(eventTypeId), isActive: true }
                  })
                : null;

            if (!coach) {
                console.warn(`[calcom-webhook] BOOKING_CREATED: no coach for eventTypeId=${eventTypeId}`);
                return;
            }

            // Skip if our own booking flow already created this row (it sets calBookingUid too)
            const existing = await prisma.coachBooking.findFirst({ where: { calBookingUid } });
            if (existing) {
                console.log(`[calcom-webhook] BOOKING_CREATED: ${calBookingUid} already tracked — skipped`);
                return;
            }

            if (!startAt || !endAt) {
                console.warn('[calcom-webhook] BOOKING_CREATED: missing startTime/endTime — skipped');
                return;
            }

            await prisma.coachBooking.create({
                data: {
                    coachId:      coach.id,
                    patientName:  attendeeName,
                    patientEmail: attendeeEmail,
                    startAt,
                    endAt,
                    status:       'external',  // externally booked, not through our app
                    calBookingUid
                }
            });
            console.log(`[calcom-webhook] ✅ BOOKING_CREATED: external booking ${calBookingUid} → coach ${coach.id}`);
            return;
        }

        // ── BOOKING_CANCELLED ─────────────────────────────────────────────────
        if (triggerEvent === 'BOOKING_CANCELLED') {
            await prisma.coachBooking.updateMany({
                where: { calBookingUid },
                data:  { status: 'cancelled' }
            });
            console.log(`[calcom-webhook] ✅ BOOKING_CANCELLED: ${calBookingUid} marked cancelled`);
            return;
        }

        // ── BOOKING_RESCHEDULED ───────────────────────────────────────────────
        // Update the slot times on our local row (already stored as IST face values).
        if (triggerEvent === 'BOOKING_RESCHEDULED') {
            if (startAt && endAt) {
                await prisma.coachBooking.updateMany({
                    where: { calBookingUid },
                    data:  { startAt, endAt }
                });
                console.log(`[calcom-webhook] ✅ BOOKING_RESCHEDULED: ${calBookingUid} times updated`);
            }
            return;
        }

        console.log(`[calcom-webhook] Unhandled trigger "${triggerEvent}" — ignored`);
    } catch (err) {
        console.error('[calcom-webhook] ❌ Unhandled error:', err?.message || err);
    }
});

export default router;
