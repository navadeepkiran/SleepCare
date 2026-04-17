-- Add subscription fields to CoachBooking so booking-only patients can have subscriptions managed from the admin dashboard
ALTER TABLE "CoachBooking"
  ADD COLUMN IF NOT EXISTS "subscription" "SubscriptionTier" NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS "subscriptionDate" TIMESTAMP(3);
