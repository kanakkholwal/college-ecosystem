-- Comment edits: when a comment was last changed. Safe to re-run.
ALTER TABLE "space_comments" ADD COLUMN IF NOT EXISTS "edited_at" timestamp with time zone;
