-- First-run onboarding marker. Accounts that existed before onboarding shipped count as done,
-- so only new students see /welcome. Safe to re-run: the cutoff keeps later sign-ups untouched.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "onboardedAt" timestamp;--> statement-breakpoint
UPDATE "users" SET "onboardedAt" = "createdAt" WHERE "onboardedAt" IS NULL AND "createdAt" < '2026-12-31';
