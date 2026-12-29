-- Spaces replace Community and Polls. The old tables are renamed, not dropped, so any rows survive
-- until a later migration removes them. Every statement is safe to re-run.
DO $$ BEGIN
  IF to_regclass('public.community_posts') IS NOT NULL AND to_regclass('public.archived_community_posts') IS NULL THEN
    ALTER TABLE "community_posts" RENAME TO "archived_community_posts";
  END IF;
  IF to_regclass('public.post_reactions') IS NOT NULL AND to_regclass('public.archived_post_reactions') IS NULL THEN
    ALTER TABLE "post_reactions" RENAME TO "archived_post_reactions";
  END IF;
  IF to_regclass('public.poll_votes') IS NOT NULL AND to_regclass('public.archived_poll_votes') IS NULL THEN
    ALTER TABLE "poll_votes" RENAME TO "archived_poll_votes";
  END IF;
  IF to_regclass('public.polls') IS NOT NULL AND to_regclass('public.archived_polls') IS NULL THEN
    ALTER TABLE "polls" RENAME TO "archived_polls";
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "displayUsernameChangedAt" timestamp;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_display_username_unique_idx" ON "users" (lower("displayUsername")) WHERE "displayUsername" <> 'not_specified';--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "spaces" (
  "id" text PRIMARY KEY NOT NULL,
  "slug" text NOT NULL,
  "name" text NOT NULL,
  "description" text NOT NULL,
  "allow_anonymous" boolean DEFAULT false NOT NULL,
  "position" integer DEFAULT 0 NOT NULL,
  "archived" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "spaces_slug_unique" UNIQUE("slug")
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "space_posts" (
  "id" text PRIMARY KEY NOT NULL,
  "space_id" text NOT NULL REFERENCES "spaces"("id") ON DELETE CASCADE,
  "kind" text DEFAULT 'text' NOT NULL,
  "title" text NOT NULL,
  "body" text DEFAULT '' NOT NULL,
  "identity" text NOT NULL,
  "author_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "alias_name" text,
  "handle" text,
  "poll_options" text[],
  "poll_multiple" boolean DEFAULT false NOT NULL,
  "poll_closes_at" timestamp with time zone,
  "score" integer DEFAULT 0 NOT NULL,
  "comment_count" integer DEFAULT 0 NOT NULL,
  "hidden" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "edited_at" timestamp with time zone,
  CONSTRAINT "space_posts_kind" CHECK ("kind" in ('text', 'poll')),
  CONSTRAINT "space_posts_identity" CHECK ("identity" in ('alias', 'anonymous')),
  CONSTRAINT "space_posts_poll_shape" CHECK ("kind" <> 'poll' or cardinality("poll_options") between 2 and 8)
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "space_posts_space_created_idx" ON "space_posts" ("space_id", "created_at" DESC);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "space_posts_created_idx" ON "space_posts" ("created_at" DESC);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "space_posts_author_idx" ON "space_posts" ("author_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "space_votes" (
  "post_id" text NOT NULL REFERENCES "space_posts"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "value" smallint NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "space_votes_post_id_user_id_pk" PRIMARY KEY("post_id", "user_id"),
  CONSTRAINT "space_votes_value" CHECK ("value" in (-1, 1))
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "space_poll_votes" (
  "post_id" text NOT NULL REFERENCES "space_posts"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "option" smallint NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "space_poll_votes_post_id_user_id_option_pk" PRIMARY KEY("post_id", "user_id", "option")
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "space_comments" (
  "id" text PRIMARY KEY NOT NULL,
  "post_id" text NOT NULL REFERENCES "space_posts"("id") ON DELETE CASCADE,
  "parent_id" text,
  "body" text NOT NULL,
  "identity" text NOT NULL,
  "author_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "alias_name" text,
  "handle" text,
  "hidden" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "space_comments_identity" CHECK ("identity" in ('alias', 'anonymous'))
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "space_comments_post_idx" ON "space_comments" ("post_id", "created_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "space_bans" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "reason" text NOT NULL,
  "banned_by" text NOT NULL,
  "expires_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
INSERT INTO "spaces" ("id", "slug", "name", "description", "allow_anonymous", "position") VALUES
  ('space_general', 'general', 'General', 'Anything about campus life that fits nowhere else.', false, 0),
  ('space_academics', 'academics', 'Academics', 'Courses, exams, professors and study help.', false, 1),
  ('space_hostel', 'hostel', 'Hostel', 'Mess, rooms, wardens and everything after 9 pm.', false, 2),
  ('space_placements', 'placements', 'Placements', 'Internships, interviews, offers and prep.', false, 3),
  ('space_clubs', 'clubs', 'Clubs & events', 'Fests, club recruitment and things to go to.', false, 4),
  ('space_lost_found', 'lost-and-found', 'Lost & found', 'Lost something on campus, or found it.', false, 5),
  ('space_buy_sell', 'buy-sell', 'Buy & sell', 'Books, cycles, coolers and anything second hand.', false, 6),
  ('space_confessions', 'confessions', 'Confessions', 'Say it without your name. Be kind; no names of real people.', true, 7)
ON CONFLICT ("slug") DO NOTHING;
