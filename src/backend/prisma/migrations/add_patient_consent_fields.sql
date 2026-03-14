-- GDPR Compliance Migration
-- Add consent tracking fields to Patient table (GDPR Art. 7 – conditions for consent)
-- Run this against your production database after deploying the schema changes.

ALTER TABLE "Patient"
  ADD COLUMN IF NOT EXISTS "consentGiven"     BOOLEAN   NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS "consentTimestamp" TIMESTAMP WITH TIME ZONE;

-- Backfill existing rows: mark as consent not given so they can be
-- re-confirmed, or set to true if you have existing written consent records.
-- UPDATE "Patient" SET "consentGiven" = TRUE, "consentTimestamp" = NOW()
-- WHERE ... (apply your own criteria);
