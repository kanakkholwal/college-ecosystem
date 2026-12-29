-- Opt-in for listing alias posts on a profile; off for everyone. Safe to re-run.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "showSpacesOnProfile" boolean DEFAULT false NOT NULL;
