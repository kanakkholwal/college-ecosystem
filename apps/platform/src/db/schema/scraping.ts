import { type InferSelectModel, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { newId } from "../ids";

// Written by apps/server, which mirrors these tables; this file owns the migrations.

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const faculties = pgTable("faculties", {
  id: text("id").primaryKey().$defaultFn(newId),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  department: text("department").notNull(),
});

/** Request headers the results site expects, one row per grading scheme. */
export const scrapeHeaderSchemes = pgTable("scrape_header_schemes", {
  id: text("id").primaryKey().$defaultFn(newId),
  scheme: text("scheme").notNull().unique(),
  url: text("url").notNull(),
  referer: text("referer").notNull(),
  csrfToken: text("csrf_token").notNull(),
  requestVerificationToken: text("request_verification_token").notNull(),
  available: boolean("available").notNull().default(true),
});

// Decision (architecture): the Mongo log kept queue, successful, failed and reasons as arrays of up to
// 10k roll numbers, rewritten per item. Here a task row holds counters and the lock; each roll
// number is one item row, so recording an outcome touches two small rows.
export const scrapeTasks = pgTable(
  "scrape_tasks",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    taskId: text("task_id").notNull().unique(),
    listType: text("list_type").notNull(),
    status: text("status").notNull(),
    processable: integer("processable").notNull().default(0),
    processed: integer("processed").notNull().default(0),
    success: integer("success").notNull().default(0),
    failed: integer("failed").notNull().default(0),
    startTime: ts("start_time").notNull().defaultNow(),
    endTime: ts("end_time"),
    lockedBy: text("locked_by"),
    lockExpiresAt: ts("lock_expires_at"),
    lastHeartbeat: ts("last_heartbeat"),
  },
  (t) => [
    index("scrape_tasks_start_idx").on(t.startTime.desc()),
    // At most one running task: concurrent starts or resumes lose with 23505 instead of both scraping.
    uniqueIndex("scrape_tasks_one_running")
      .on(t.status)
      .where(sql`${t.status} = 'scraping'`),
  ]
);

export const SCRAPE_ITEM_STATES = ["queued", "success", "failed"] as const;

export const scrapeTaskItems = pgTable(
  "scrape_task_items",
  {
    taskId: text("task_id")
      .notNull()
      .references(() => scrapeTasks.taskId, { onDelete: "cascade" }),
    rollNo: text("roll_no").notNull(),
    state: text("state", { enum: SCRAPE_ITEM_STATES })
      .notNull()
      .default("queued"),
    // Queue order, so a resumed task picks up where it stopped.
    position: integer("position").notNull(),
    reason: text("reason"),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.taskId, t.rollNo] }),
    check(
      "scrape_task_items_state",
      sql`${t.state} in ('queued', 'success', 'failed')`
    ),
    index("scrape_task_items_queue_idx").on(t.taskId, t.state, t.position),
  ]
);

export type FacultyRow = InferSelectModel<typeof faculties>;
export type ScrapeTaskRow = InferSelectModel<typeof scrapeTasks>;
export type ScrapeTaskItemRow = InferSelectModel<typeof scrapeTaskItems>;
