import { type InferSelectModel, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { z } from "zod";
import { newId } from "../ids";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () =>
  ts("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// --- Community ---

export const communityPosts = pgTable(
  "community_posts",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    title: text("title").notNull(),
    content: text("content").notNull(),
    contentJson: jsonb("content_json").$type<Record<string, unknown>>(),
    category: text("category").notNull(),
    subCategory: text("sub_category"),
    views: integer("views").notNull().default(0),
    // Copied from users at write time, as the Mongo documents did.
    authorId: text("author_id").notNull(),
    authorName: text("author_name").notNull(),
    authorUsername: text("author_username").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("community_posts_category_created_idx").on(
      t.category,
      t.createdAt.desc()
    ),
    index("community_posts_author_idx").on(t.authorId),
  ]
);

export const POST_REACTIONS = ["like", "save"] as const;

/** Was `likes[]` and `savedBy[]` on the post. */
export const postReactions = pgTable(
  "post_reactions",
  {
    postId: text("post_id")
      .notNull()
      .references(() => communityPosts.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    kind: text("kind", { enum: POST_REACTIONS }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.userId, t.kind] }),
    check("post_reactions_kind", sql`${t.kind} in ('like', 'save')`),
    index("post_reactions_user_idx").on(t.userId, t.kind),
  ]
);

// --- Polls ---

export const polls = pgTable(
  "polls",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    question: text("question").notNull(),
    description: text("description"),
    options: text("options").array().notNull(),
    multipleChoice: boolean("multiple_choice").notNull().default(false),
    closesAt: ts("closes_at").notNull(),
    // A username, not a user id, as in the Mongo documents.
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("polls_min_options", sql`cardinality(${t.options}) >= 2`),
    index("polls_closes_at_idx").on(t.closesAt),
  ]
);

/** Was `Poll.votes[]`; a multiple-choice ballot is one row per chosen option. */
export const pollVotes = pgTable(
  "poll_votes",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    pollId: text("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    option: text("option").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("poll_votes_once_per_option_idx").on(
      t.pollId,
      t.userId,
      t.option
    ),
    index("poll_votes_user_idx").on(t.userId),
  ]
);

// --- Announcements and events ---

export const announcements = pgTable(
  "announcements",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    title: text("title").notNull(),
    content: text("content").notNull(),
    relatedFor: text("related_for").notNull(),
    // Mongo deleted expired rows through a TTL index; readers filter on this and a cron purges.
    expiresAt: ts("expires_at")
      .notNull()
      .default(sql`now() + interval '2 days'`),
    createdById: text("created_by_id").notNull(),
    createdByName: text("created_by_name").notNull(),
    createdByUsername: text("created_by_username").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("announcements_expires_at_idx").on(t.expiresAt)]
);

export const events = pgTable(
  "events",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    title: text("title").notNull(),
    description: text("description"),
    links: text("links").array().notNull().default(sql`'{}'::text[]`),
    time: ts("time").notNull(),
    endDate: ts("end_date"),
    eventType: text("event_type").notNull(),
    location: text("location"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("events_title_length", sql`char_length(${t.title}) >= 3`),
    index("events_time_idx").on(t.time),
  ]
);

// --- Timetables ---

export const timetableEventSchema = z.object({
  _id: z.string().optional(),
  title: z.string(),
  description: z.string().optional(),
  heldBy: z.string().optional(),
});
export const timetableDaySchema = z.object({
  day: z.number().int().min(0).max(6),
  timeSlots: z.array(
    z.object({
      startTime: z.number().int().min(0).max(9),
      endTime: z.number().int().min(0).max(10),
      events: z.array(timetableEventSchema),
    })
  ),
});
/** Gate for every write to `timetables.schedule`; read and written whole. */
export const timetableScheduleSchema = z.array(timetableDaySchema);
export type TimetableSchedule = z.infer<typeof timetableScheduleSchema>;

export const TIMETABLE_STATUSES = ["draft", "published", "archived"] as const;

export const timetables = pgTable(
  "timetables",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    departmentCode: text("department_code").notNull(),
    sectionName: text("section_name").notNull(),
    year: integer("year").notNull(),
    semester: integer("semester").notNull(),
    schedule: jsonb("schedule")
      .$type<TimetableSchedule>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    author: text("author").notNull(),
    status: text("status", { enum: TIMETABLE_STATUSES })
      .notNull()
      .default("draft"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("timetables_year", sql`${t.year} between 1 and 5`),
    check("timetables_semester", sql`${t.semester} between 1 and 10`),
    check(
      "timetables_status",
      sql`${t.status} in ('draft', 'published', 'archived')`
    ),
    check(
      "timetables_schedule_array",
      sql`jsonb_typeof(${t.schedule}) = 'array'`
    ),
    uniqueIndex("timetables_section_idx").on(
      t.departmentCode,
      t.year,
      t.semester,
      t.sectionName
    ),
  ]
);

export type CommunityPostRow = InferSelectModel<typeof communityPosts>;
export type PollRow = InferSelectModel<typeof polls>;
export type PollVoteRow = InferSelectModel<typeof pollVotes>;
export type AnnouncementRow = InferSelectModel<typeof announcements>;
export type EventRow = InferSelectModel<typeof events>;
export type TimetableRow = InferSelectModel<typeof timetables>;
