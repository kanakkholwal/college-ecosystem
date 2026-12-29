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

// --- Announcements and events ---

export const NOTICE_URGENCIES = ["normal", "important", "urgent"] as const;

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
    // Notice board (the UI name for announcements): who it is from, how loud, and who sees it.
    createdByRole: text("created_by_role"),
    urgency: text("urgency", { enum: NOTICE_URGENCIES })
      .notNull()
      .default("normal"),
    pinned: boolean("pinned").notNull().default(false),
    // Empty array = everyone; otherwise a reader must match every non-empty list.
    audienceDepartments: text("audience_departments")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    audienceYears: integer("audience_years")
      .array()
      .notNull()
      .default(sql`'{}'::integer[]`),
    audienceHostels: text("audience_hostels")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    audienceRoles: text("audience_roles")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("announcements_expires_at_idx").on(t.expiresAt),
    check(
      "announcements_urgency",
      sql`${t.urgency} in ('normal', 'important', 'urgent')`
    ),
  ]
);

/** Who has opened which notice, for unread markers. */
export const announcementReads = pgTable(
  "announcement_reads",
  {
    announcementId: text("announcement_id")
      .notNull()
      .references(() => announcements.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    readAt: ts("read_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.announcementId, t.userId] })]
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

export type AnnouncementRow = InferSelectModel<typeof announcements>;
export type EventRow = InferSelectModel<typeof events>;
export type TimetableRow = InferSelectModel<typeof timetables>;
