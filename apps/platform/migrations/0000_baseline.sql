-- Snapshot of the live schema when migrations replaced drizzle-kit push. Existing databases get
-- it recorded as applied by scripts/migrate.ts; only fresh databases run it.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TYPE "public"."department_name_enum" AS ENUM('Staff', 'Computer Science and Engineering', 'Electronics and Communication Engineering', 'Electrical Engineering', 'Mechanical Engineering', 'Civil Engineering', 'Chemical Engineering', 'Materials Science and Engineering', 'Mathematics & Scientific Computing', 'Architecture', 'Engineering Physics');--> statement-breakpoint
CREATE TYPE "public"."user_gender_enum" AS ENUM('male', 'female', 'not_specified');--> statement-breakpoint
CREATE TYPE "public"."user_roles_enum" AS ENUM('admin', 'student', 'faculty', 'hod', 'cr', 'staff', 'assistant', 'mmca', 'warden', 'librarian', 'assistant_warden', 'chief_warden', 'guard');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"issuer" text NOT NULL,
	"accountId" text NOT NULL,
	"providerId" text NOT NULL,
	"userId" text NOT NULL,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp,
	"refreshTokenExpiresAt" timestamp,
	"scope" text,
	"password" text,
	"createdAt" timestamp NOT NULL,
	"updatedAt" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "books_and_references" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid,
	"name" text NOT NULL,
	"link" text NOT NULL,
	"type" varchar(10) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chapters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"topics" text[] DEFAULT '{}' NOT NULL,
	"lectures" integer,
	"course_id" uuid
);
--> statement-breakpoint
CREATE TABLE "comments" (
	"id" serial PRIMARY KEY NOT NULL,
	"page" varchar(256) NOT NULL,
	"thread" integer,
	"author" varchar(256) NOT NULL,
	"content" json NOT NULL,
	"timestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "courses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code" varchar(10) NOT NULL,
	"type" text NOT NULL,
	"credits" integer NOT NULL,
	"department" text NOT NULL,
	"outcomes" text[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "courses_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "personal_attendance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"subject_code" text NOT NULL,
	"subject_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "personal_attendance_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"date" timestamp with time zone DEFAULT now(),
	"is_present" boolean NOT NULL,
	"user_id" text NOT NULL,
	"record_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "previous_papers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid,
	"year" integer NOT NULL,
	"exam" varchar(10) NOT NULL,
	"link" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rateLimits" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"lastRequest" bigint NOT NULL,
	CONSTRAINT "rateLimits_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "comment_rates" (
	"userId" varchar(256) NOT NULL,
	"commentId" integer NOT NULL,
	"like" boolean NOT NULL,
	CONSTRAINT "comment_rates_userId_commentId_pk" PRIMARY KEY("userId","commentId")
);
--> statement-breakpoint
CREATE TABLE "comment_roles" (
	"userId" varchar(256) PRIMARY KEY NOT NULL,
	"name" varchar(256) NOT NULL,
	"canDelete" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "room_usage_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid,
	"userId" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_number" text NOT NULL,
	"room_type" varchar(20) DEFAULT 'classroom' NOT NULL,
	"current_status" varchar(10) DEFAULT 'available' NOT NULL,
	"last_updated_time" timestamp with time zone DEFAULT now(),
	"capacity" integer,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "rooms_room_number_unique" UNIQUE("room_number")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"expiresAt" timestamp NOT NULL,
	"token" text NOT NULL,
	"createdAt" timestamp NOT NULL,
	"updatedAt" timestamp NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"userId" text NOT NULL,
	"impersonatedBy" text,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"username" text NOT NULL,
	"displayUsername" text DEFAULT 'not_specified' NOT NULL,
	"emailVerified" boolean NOT NULL,
	"image" text,
	"createdAt" timestamp NOT NULL,
	"updatedAt" timestamp NOT NULL,
	"role" text DEFAULT 'user' NOT NULL,
	"other_roles" "user_roles_enum"[] DEFAULT '{}' NOT NULL,
	"other_emails" text[] DEFAULT '{}' NOT NULL,
	"gender" "user_gender_enum" DEFAULT 'not_specified' NOT NULL,
	"hostelId" text,
	"department" "department_name_enum" NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp NOT NULL,
	"createdAt" timestamp,
	"updatedAt" timestamp
);
--> statement-breakpoint
CREATE TABLE "announcements" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"related_for" text NOT NULL,
	"expires_at" timestamp with time zone DEFAULT now() + interval '2 days' NOT NULL,
	"created_by_id" text NOT NULL,
	"created_by_name" text NOT NULL,
	"created_by_username" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_posts" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"content_json" jsonb,
	"category" text NOT NULL,
	"sub_category" text,
	"views" integer DEFAULT 0 NOT NULL,
	"author_id" text NOT NULL,
	"author_name" text NOT NULL,
	"author_username" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"links" text[] DEFAULT '{}'::text[] NOT NULL,
	"time" timestamp with time zone NOT NULL,
	"end_date" timestamp with time zone,
	"event_type" text NOT NULL,
	"location" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_title_length" CHECK (char_length("events"."title") >= 3)
);
--> statement-breakpoint
CREATE TABLE "poll_votes" (
	"id" text PRIMARY KEY NOT NULL,
	"poll_id" text NOT NULL,
	"user_id" text NOT NULL,
	"option" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "polls" (
	"id" text PRIMARY KEY NOT NULL,
	"question" text NOT NULL,
	"description" text,
	"options" text[] NOT NULL,
	"multiple_choice" boolean DEFAULT false NOT NULL,
	"closes_at" timestamp with time zone NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "polls_min_options" CHECK (cardinality("polls"."options") >= 2)
);
--> statement-breakpoint
CREATE TABLE "post_reactions" (
	"post_id" text NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "post_reactions_post_id_user_id_kind_pk" PRIMARY KEY("post_id","user_id","kind"),
	CONSTRAINT "post_reactions_kind" CHECK ("post_reactions"."kind" in ('like', 'save'))
);
--> statement-breakpoint
CREATE TABLE "timetables" (
	"id" text PRIMARY KEY NOT NULL,
	"department_code" text NOT NULL,
	"section_name" text NOT NULL,
	"year" integer NOT NULL,
	"semester" integer NOT NULL,
	"schedule" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"author" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "timetables_year" CHECK ("timetables"."year" between 1 and 5),
	CONSTRAINT "timetables_semester" CHECK ("timetables"."semester" between 1 and 10),
	CONSTRAINT "timetables_status" CHECK ("timetables"."status" in ('draft', 'published', 'archived')),
	CONSTRAINT "timetables_schedule_array" CHECK (jsonb_typeof("timetables"."schedule") = 'array')
);
--> statement-breakpoint
CREATE TABLE "allotment_slots" (
	"id" text PRIMARY KEY NOT NULL,
	"hostel_id" text NOT NULL,
	"starting_time" timestamp with time zone NOT NULL,
	"ending_time" timestamp with time zone NOT NULL,
	"alloted_for" text[] DEFAULT '{}'::text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hostel_rooms" (
	"id" text PRIMARY KEY NOT NULL,
	"hostel_id" text NOT NULL,
	"room_number" text NOT NULL,
	"capacity" integer NOT NULL,
	"occupied_seats" integer DEFAULT 0 NOT NULL,
	"host_student_id" text,
	"is_locked" boolean DEFAULT false NOT NULL,
	CONSTRAINT "hostel_rooms_capacity" CHECK ("hostel_rooms"."capacity" between 1 and 7),
	CONSTRAINT "hostel_rooms_occupancy" CHECK ("hostel_rooms"."occupied_seats" >= 0)
);
--> statement-breakpoint
CREATE TABLE "hostel_staff" (
	"id" text PRIMARY KEY NOT NULL,
	"hostel_id" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"role" text NOT NULL,
	"user_id" text,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "hostel_staff_role" CHECK ("hostel_staff"."role" in ('warden', 'mmca', 'assistant_warden'))
);
--> statement-breakpoint
CREATE TABLE "hostel_students" (
	"id" text PRIMARY KEY NOT NULL,
	"roll_number" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"gender" text NOT NULL,
	"position" text DEFAULT 'none' NOT NULL,
	"cgpi" real DEFAULT 0 NOT NULL,
	"user_id" text,
	"hostel_id" text,
	"hostel_slug" text,
	"room_number" text DEFAULT 'UNKNOWN' NOT NULL,
	"phone_number" text,
	"banned" boolean DEFAULT false NOT NULL,
	"banned_till" timestamp with time zone,
	"banned_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hostel_students_roll_number_unique" UNIQUE("roll_number"),
	CONSTRAINT "hostel_students_email_unique" UNIQUE("email"),
	CONSTRAINT "hostel_students_gender" CHECK ("hostel_students"."gender" in ('male', 'female', 'not_specified'))
);
--> statement-breakpoint
CREATE TABLE "hostels" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"gender" text NOT NULL,
	"warden_name" text NOT NULL,
	"warden_email" text NOT NULL,
	"warden_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hostels_slug_unique" UNIQUE("slug"),
	CONSTRAINT "hostels_gender" CHECK ("hostels"."gender" in ('male', 'female', 'guest_hostel'))
);
--> statement-breakpoint
CREATE TABLE "outpasses" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"hostel_id" text NOT NULL,
	"room_number" text NOT NULL,
	"address" text NOT NULL,
	"reason" text NOT NULL,
	"expected_out_time" timestamp with time zone NOT NULL,
	"expected_in_time" timestamp with time zone NOT NULL,
	"actual_out_time" timestamp with time zone,
	"actual_in_time" timestamp with time zone,
	"valid_till" timestamp with time zone,
	"status" text DEFAULT 'pending' NOT NULL,
	"rejection_reason" varchar(500),
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"exit_logged_by" text,
	"entry_logged_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "outpasses_reason" CHECK ("outpasses"."reason" in ('outing', 'medical', 'home', 'market', 'other')),
	CONSTRAINT "outpasses_status" CHECK ("outpasses"."status" in ('pending', 'approved', 'rejected', 'in_use', 'processed'))
);
--> statement-breakpoint
CREATE TABLE "room_members" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"room_id" text NOT NULL,
	"hostel_id" text NOT NULL,
	CONSTRAINT "room_members_student_id_unique" UNIQUE("student_id")
);
--> statement-breakpoint
CREATE TABLE "results" (
	"id" text PRIMARY KEY NOT NULL,
	"roll_no" text NOT NULL,
	"name" text NOT NULL,
	"branch" text NOT NULL,
	"batch" integer NOT NULL,
	"programme" text NOT NULL,
	"gender" text DEFAULT 'not_specified' NOT NULL,
	"semesters" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"latest_cgpi" real GENERATED ALWAYS AS (coalesce((semesters -> -1 ->> 'cgpi')::real, 0)) STORED NOT NULL,
	"prev_cgpi" real GENERATED ALWAYS AS ((semesters -> -2 ->> 'cgpi')::real) STORED,
	"semester_count" integer GENERATED ALWAYS AS (jsonb_array_length(semesters)) STORED NOT NULL,
	"has_backlog" boolean GENERATED ALWAYS AS (jsonb_path_exists(semesters, '$[*].courses[*] ? (@.cgpi == 0)')) STORED NOT NULL,
	"rank_college" integer DEFAULT 0 NOT NULL,
	"rank_batch" integer DEFAULT 0 NOT NULL,
	"rank_branch" integer DEFAULT 0 NOT NULL,
	"rank_class" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "results_roll_no_unique" UNIQUE("roll_no"),
	CONSTRAINT "results_semesters_array" CHECK (jsonb_typeof("results"."semesters") = 'array'),
	CONSTRAINT "results_gender" CHECK ("results"."gender" in ('male', 'female', 'not_specified'))
);
--> statement-breakpoint
CREATE TABLE "faculties" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"department" text NOT NULL,
	CONSTRAINT "faculties_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "scrape_header_schemes" (
	"id" text PRIMARY KEY NOT NULL,
	"scheme" text NOT NULL,
	"url" text NOT NULL,
	"referer" text NOT NULL,
	"csrf_token" text NOT NULL,
	"request_verification_token" text NOT NULL,
	"available" boolean DEFAULT true NOT NULL,
	CONSTRAINT "scrape_header_schemes_scheme_unique" UNIQUE("scheme")
);
--> statement-breakpoint
CREATE TABLE "scrape_task_items" (
	"task_id" text NOT NULL,
	"roll_no" text NOT NULL,
	"state" text DEFAULT 'queued' NOT NULL,
	"position" integer NOT NULL,
	"reason" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scrape_task_items_task_id_roll_no_pk" PRIMARY KEY("task_id","roll_no"),
	CONSTRAINT "scrape_task_items_state" CHECK ("scrape_task_items"."state" in ('queued', 'success', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "scrape_tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"task_id" text NOT NULL,
	"list_type" text NOT NULL,
	"status" text NOT NULL,
	"processable" integer DEFAULT 0 NOT NULL,
	"processed" integer DEFAULT 0 NOT NULL,
	"success" integer DEFAULT 0 NOT NULL,
	"failed" integer DEFAULT 0 NOT NULL,
	"start_time" timestamp with time zone DEFAULT now() NOT NULL,
	"end_time" timestamp with time zone,
	"locked_by" text,
	"lock_expires_at" timestamp with time zone,
	"last_heartbeat" timestamp with time zone,
	CONSTRAINT "scrape_tasks_task_id_unique" UNIQUE("task_id")
);
--> statement-breakpoint
CREATE TABLE "app_state" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"expires_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "books_and_references" ADD CONSTRAINT "books_and_references_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_attendance" ADD CONSTRAINT "personal_attendance_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_attendance_records" ADD CONSTRAINT "personal_attendance_records_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_attendance_records" ADD CONSTRAINT "personal_attendance_records_record_id_personal_attendance_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."personal_attendance"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "previous_papers" ADD CONSTRAINT "previous_papers_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_usage_history" ADD CONSTRAINT "room_usage_history_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_usage_history" ADD CONSTRAINT "room_usage_history_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_poll_id_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_reactions" ADD CONSTRAINT "post_reactions_post_id_community_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."community_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "allotment_slots" ADD CONSTRAINT "allotment_slots_hostel_id_hostels_id_fk" FOREIGN KEY ("hostel_id") REFERENCES "public"."hostels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hostel_rooms" ADD CONSTRAINT "hostel_rooms_hostel_id_hostels_id_fk" FOREIGN KEY ("hostel_id") REFERENCES "public"."hostels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hostel_rooms" ADD CONSTRAINT "hostel_rooms_host_student_id_hostel_students_id_fk" FOREIGN KEY ("host_student_id") REFERENCES "public"."hostel_students"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hostel_staff" ADD CONSTRAINT "hostel_staff_hostel_id_hostels_id_fk" FOREIGN KEY ("hostel_id") REFERENCES "public"."hostels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hostel_students" ADD CONSTRAINT "hostel_students_hostel_id_hostels_id_fk" FOREIGN KEY ("hostel_id") REFERENCES "public"."hostels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outpasses" ADD CONSTRAINT "outpasses_student_id_hostel_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."hostel_students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outpasses" ADD CONSTRAINT "outpasses_hostel_id_hostels_id_fk" FOREIGN KEY ("hostel_id") REFERENCES "public"."hostels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_members" ADD CONSTRAINT "room_members_student_id_hostel_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."hostel_students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_members" ADD CONSTRAINT "room_members_room_id_hostel_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."hostel_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_members" ADD CONSTRAINT "room_members_hostel_id_hostels_id_fk" FOREIGN KEY ("hostel_id") REFERENCES "public"."hostels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scrape_task_items" ADD CONSTRAINT "scrape_task_items_task_id_scrape_tasks_task_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."scrape_tasks"("task_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_issuer_accountId_uidx" ON "accounts" USING btree ("issuer","accountId");--> statement-breakpoint
CREATE INDEX "comment_idx" ON "comment_rates" USING btree ("commentId");--> statement-breakpoint
CREATE INDEX "announcements_expires_at_idx" ON "announcements" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "community_posts_category_created_idx" ON "community_posts" USING btree ("category","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "community_posts_author_idx" ON "community_posts" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "events_time_idx" ON "events" USING btree ("time");--> statement-breakpoint
CREATE UNIQUE INDEX "poll_votes_once_per_option_idx" ON "poll_votes" USING btree ("poll_id","user_id","option");--> statement-breakpoint
CREATE INDEX "poll_votes_user_idx" ON "poll_votes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "polls_closes_at_idx" ON "polls" USING btree ("closes_at");--> statement-breakpoint
CREATE INDEX "post_reactions_user_idx" ON "post_reactions" USING btree ("user_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "timetables_section_idx" ON "timetables" USING btree ("department_code","year","semester","section_name");--> statement-breakpoint
CREATE INDEX "allotment_slots_hostel_idx" ON "allotment_slots" USING btree ("hostel_id");--> statement-breakpoint
CREATE UNIQUE INDEX "hostel_rooms_hostel_number_idx" ON "hostel_rooms" USING btree ("hostel_id","room_number");--> statement-breakpoint
CREATE UNIQUE INDEX "hostel_staff_hostel_email_idx" ON "hostel_staff" USING btree ("hostel_id","email");--> statement-breakpoint
CREATE INDEX "hostel_staff_email_idx" ON "hostel_staff" USING btree ("email");--> statement-breakpoint
CREATE INDEX "hostel_staff_user_idx" ON "hostel_staff" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "hostel_students_hostel_idx" ON "hostel_students" USING btree ("hostel_id");--> statement-breakpoint
CREATE INDEX "hostel_students_user_idx" ON "hostel_students" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "hostels_warden_email_idx" ON "hostels" USING btree ("warden_email");--> statement-breakpoint
CREATE INDEX "outpasses_hostel_status_idx" ON "outpasses" USING btree ("hostel_id","status","created_at");--> statement-breakpoint
CREATE INDEX "outpasses_student_created_idx" ON "outpasses" USING btree ("student_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "one_open_outpass_per_student" ON "outpasses" USING btree ("student_id") WHERE "outpasses"."status" in ('pending', 'in_use');--> statement-breakpoint
CREATE INDEX "room_members_room_idx" ON "room_members" USING btree ("room_id");--> statement-breakpoint
CREATE INDEX "results_batch_branch_idx" ON "results" USING btree ("batch","branch");--> statement-breakpoint
CREATE INDEX "results_rank_college_idx" ON "results" USING btree ("rank_college");--> statement-breakpoint
CREATE INDEX "results_name_trgm_idx" ON "results" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "results_roll_trgm_idx" ON "results" USING gin ("roll_no" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "scrape_task_items_queue_idx" ON "scrape_task_items" USING btree ("task_id","state","position");--> statement-breakpoint
CREATE INDEX "scrape_tasks_start_idx" ON "scrape_tasks" USING btree ("start_time" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "scrape_tasks_one_running" ON "scrape_tasks" USING btree ("status") WHERE "scrape_tasks"."status" = 'scraping';--> statement-breakpoint
CREATE INDEX "app_state_expires_idx" ON "app_state" USING btree ("expires_at");