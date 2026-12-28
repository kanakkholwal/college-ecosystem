import { type InferSelectModel, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { z } from "zod";
import { newId } from "./ids";

// Mirror of apps/platform/src/db/schema/{results,scraping}.ts, which owns the migrations.
// apps/platform/scripts/check-db-contract.ts fails on any drift between the two.

export const courseResultSchema = z.object({
  name: z.string(),
  code: z.string(),
  cgpi: z.number(),
  grade: z.string().optional(),
  credits: z.number().min(0).optional(),
  sub_points: z.number().min(0).optional(),
});

export const semesterResultSchema = z.object({
  sgpi: z.number(),
  cgpi: z.number(),
  semester: z.string(),
  sgpi_total: z.number(),
  cgpi_total: z.number(),
  courses: z.array(courseResultSchema),
});

/** Gate for every write to `results.semesters`. */
export const semesterArraySchema = z.array(semesterResultSchema);
export type SemesterResult = z.infer<typeof semesterResultSchema>;

export const RESULT_GENDERS = ["male", "female", "not_specified"] as const;

export const results = pgTable(
  "results",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    rollNo: text("roll_no").notNull().unique(),
    name: text("name").notNull(),
    branch: text("branch").notNull(),
    batch: integer("batch").notNull(),
    programme: text("programme").notNull(),
    gender: text("gender", { enum: RESULT_GENDERS })
      .notNull()
      .default("not_specified"),
    semesters: jsonb("semesters")
      .$type<SemesterResult[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    latestCgpi: real("latest_cgpi")
      .notNull()
      .generatedAlwaysAs(sql`coalesce((semesters -> -1 ->> 'cgpi')::real, 0)`),
    prevCgpi: real("prev_cgpi").generatedAlwaysAs(
      sql`(semesters -> -2 ->> 'cgpi')::real`
    ),
    semesterCount: integer("semester_count")
      .notNull()
      .generatedAlwaysAs(sql`jsonb_array_length(semesters)`),
    hasBacklog: boolean("has_backlog")
      .notNull()
      .generatedAlwaysAs(
        sql`jsonb_path_exists(semesters, '$[*].courses[*] ? (@.cgpi == 0)')`
      ),
    rankCollege: integer("rank_college").notNull().default(0),
    rankBatch: integer("rank_batch").notNull().default(0),
    rankBranch: integer("rank_branch").notNull().default(0),
    rankClass: integer("rank_class").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check(
      "results_semesters_array",
      sql`jsonb_typeof(${t.semesters}) = 'array'`
    ),
    check(
      "results_gender",
      sql`${t.gender} in ('male', 'female', 'not_specified')`
    ),
    index("results_batch_branch_idx").on(t.batch, t.branch),
    index("results_rank_college_idx").on(t.rankCollege),
    index("results_name_trgm_idx").using("gin", sql`${t.name} gin_trgm_ops`),
    index("results_roll_trgm_idx").using("gin", sql`${t.rollNo} gin_trgm_ops`),
  ]
);

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const scrapeHeaderSchemes = pgTable("scrape_header_schemes", {
  id: text("id").primaryKey().$defaultFn(newId),
  scheme: text("scheme").notNull().unique(),
  url: text("url").notNull(),
  referer: text("referer").notNull(),
  csrfToken: text("csrf_token").notNull(),
  requestVerificationToken: text("request_verification_token").notNull(),
  available: boolean("available").notNull().default(true),
});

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

export type ResultRow = InferSelectModel<typeof results>;
export type ScrapeTaskRow = InferSelectModel<typeof scrapeTasks>;
export type HeaderSchemeRow = InferSelectModel<typeof scrapeHeaderSchemes>;
