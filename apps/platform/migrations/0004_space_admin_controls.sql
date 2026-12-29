-- Admin controls: locked spaces, pinned and comment-locked posts. Safe to re-run.
ALTER TABLE "spaces" ADD COLUMN IF NOT EXISTS "locked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "space_posts" ADD COLUMN IF NOT EXISTS "pinned" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "space_posts" ADD COLUMN IF NOT EXISTS "locked" boolean DEFAULT false NOT NULL;
