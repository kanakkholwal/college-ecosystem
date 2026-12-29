-- Notice board: the announcements table keeps its name and gains targeting, urgency and pins;
-- announcement_reads tracks unread notices. Safe to re-run.
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "created_by_role" text;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "urgency" text DEFAULT 'normal' NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "pinned" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "audience_departments" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "audience_years" integer[] DEFAULT '{}'::integer[] NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "audience_hostels" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "audience_roles" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "announcements" ADD CONSTRAINT "announcements_urgency" CHECK ("urgency" in ('normal', 'important', 'urgent'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "announcement_reads" (
  "announcement_id" text NOT NULL REFERENCES "announcements"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL,
  "read_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "announcement_reads_announcement_id_user_id_pk" PRIMARY KEY("announcement_id", "user_id")
);
