import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import {
  LIST_TYPE,
  type listType,
  TASK_STATUS,
} from "./constants/result_scraping";
import { db } from "./db";
import { scrapeTaskItems, scrapeTasks } from "./db/schema";
import type { ScrapeMessage } from "./env";
import { getListOfRollNos, scrapeAndSaveResult } from "./lib/result_utils";
import { ScrapeError } from "./lib/scrape-error";

const ITEM_INSERT_CHUNK = 1000;
const SEND_BATCH_MAX = 100;
// A consumer touches last_heartbeat per message; a scraping task silent this long is stalled.
export const STALL_AFTER_MINUTES = 10;

/** Errors whose message is written for the admin. */
export class TaskError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409 | 503 = 400
  ) {
    super(message);
  }
}

const isListType = (value: unknown): value is listType =>
  Object.values(LIST_TYPE).includes(value as listType);

const rollsPerMessage = (env: Env) => {
  const n = Number.parseInt(env.ROLLS_PER_MESSAGE ?? "", 10);
  return Number.isInteger(n) && n > 0 ? n : 2;
};

/** Parks running tasks that went silent, so their late messages stop and a new run can start. */
async function fenceStalledTasks(exceptTaskKey?: string) {
  await db
    .update(scrapeTasks)
    .set({ status: TASK_STATUS.CANCELLED })
    .where(
      and(
        eq(scrapeTasks.status, TASK_STATUS.SCRAPING),
        sql`coalesce(${scrapeTasks.lastHeartbeat}, ${scrapeTasks.startTime}) < now() - ${STALL_AFTER_MINUTES} * interval '1 minute'`,
        exceptTaskKey ? ne(scrapeTasks.taskId, exceptTaskKey) : undefined
      )
    );
}

/** The scrape_tasks_one_running index refused a second running task. */
function isRunningConflict(err: unknown): boolean {
  for (let e = err, depth = 0; e && depth < 5; depth++) {
    const { code, constraint, cause } = e as {
      code?: unknown;
      constraint?: unknown;
      cause?: unknown;
    };
    if (code === "23505" && constraint === "scrape_tasks_one_running")
      return true;
    e = cause;
  }
  return false;
}

/** One running task at a time keeps the college site load and the daily queue quota predictable. */
async function admit<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (err) {
    if (!isRunningConflict(err)) throw err;
    throw new TaskError(
      "Another scrape is still running. Stop it or wait for it to finish.",
      409
    );
  }
}

/** Sends the rolls in queue order; on failure the task is parked so a resume can re-send them. */
async function enqueue(
  env: Env,
  taskKey: string,
  runId: string,
  rollNos: string[]
) {
  const size = rollsPerMessage(env);
  const messages: { body: ScrapeMessage }[] = [];
  for (let i = 0; i < rollNos.length; i += size) {
    messages.push({
      body: { taskKey, runId, rollNos: rollNos.slice(i, i + size) },
    });
  }
  try {
    for (let i = 0; i < messages.length; i += SEND_BATCH_MAX) {
      await env.SCRAPE_QUEUE.sendBatch(messages.slice(i, i + SEND_BATCH_MAX));
    }
  } catch (err) {
    console.error("[tasks] enqueue failed", err);
    await db
      .update(scrapeTasks)
      .set({ status: TASK_STATUS.CANCELLED })
      .where(
        and(eq(scrapeTasks.taskId, taskKey), eq(scrapeTasks.lockedBy, runId))
      );
    // Workers Free includes 10k queue operations a day (3 per message).
    throw new TaskError(
      "The queue refused the job, likely the daily free quota. Resume the task tomorrow.",
      503
    );
  }
}

export async function createTask(env: Env, list: unknown) {
  if (!isListType(list)) throw new TaskError("Unknown list type");
  await fenceStalledTasks();
  const rollNos = Array.from(await getListOfRollNos(list));
  if (rollNos.length === 0) throw new TaskError("No roll numbers found");

  const taskKey = `scrape:${list}:${Date.now()}`;
  const runId = crypto.randomUUID();
  const itemInserts = Array.from(
    { length: Math.ceil(rollNos.length / ITEM_INSERT_CHUNK) },
    (_, k) => {
      const start = k * ITEM_INSERT_CHUNK;
      return db.insert(scrapeTaskItems).values(
        rollNos.slice(start, start + ITEM_INSERT_CHUNK).map((rollNo, j) => ({
          taskId: taskKey,
          rollNo,
          position: start + j,
        }))
      );
    }
  );
  // neon-http batches run in one transaction, so items never exist without their task.
  const [[task]] = await admit(() =>
    db.batch([
      db
        .insert(scrapeTasks)
        .values({
          taskId: taskKey,
          listType: list,
          status: TASK_STATUS.SCRAPING,
          processable: rollNos.length,
          lockedBy: runId,
          lastHeartbeat: sql`now()`,
        })
        .returning({ id: scrapeTasks.id }),
      ...itemInserts,
    ])
  );
  await enqueue(env, taskKey, runId, rollNos);
  return { id: task.id, queued: rollNos.length };
}

/** Resume re-sends what is still queued; retry first moves failed items back into the queue. */
export async function requeueTask(env: Env, id: string, mode: unknown) {
  if (mode !== "resume" && mode !== "retry") {
    throw new TaskError("Mode must be resume or retry");
  }
  const [task] = await db
    .select({ taskId: scrapeTasks.taskId })
    .from(scrapeTasks)
    .where(eq(scrapeTasks.id, id))
    .limit(1);
  if (!task) throw new TaskError("Task not found", 404);
  await fenceStalledTasks(task.taskId);

  // A new run token makes messages from any earlier run of this task skip themselves.
  // Counters drop by the requeued count, so processed never runs past processable.
  const runId = crypto.randomUUID();
  await admit(() =>
    db.execute(sql`
    with requeued as (
      update ${scrapeTaskItems}
      set state = 'queued', reason = null, updated_at = now()
      where task_id = ${task.taskId} and state = 'failed' and ${mode === "retry"}
      returning 1
    ), n as (select count(*)::int as c from requeued)
    update ${scrapeTasks}
    set status = ${TASK_STATUS.SCRAPING}, locked_by = ${runId}, end_time = null,
        last_heartbeat = now(),
        processed = processed - (select c from n), failed = failed - (select c from n)
    where task_id = ${task.taskId}
  `)
  );

  const queued = await db
    .select({ rollNo: scrapeTaskItems.rollNo })
    .from(scrapeTaskItems)
    .where(
      and(
        eq(scrapeTaskItems.taskId, task.taskId),
        eq(scrapeTaskItems.state, "queued")
      )
    )
    .orderBy(asc(scrapeTaskItems.position));
  if (queued.length === 0) {
    await finishIfDrained(task.taskId, runId);
    return { id, queued: 0 };
  }
  await enqueue(
    env,
    task.taskId,
    runId,
    queued.map((r) => r.rollNo)
  );
  return { id, queued: queued.length };
}

/** Item state and task counters in one statement; an item already recorded is not counted twice. */
async function recordOutcome(
  taskKey: string,
  rollNo: string,
  outcome: Awaited<ReturnType<typeof scrapeAndSaveResult>>
) {
  const reason = outcome.success ? null : outcome.error || "Unknown error";
  await db.execute(sql`
    with item as (
      update ${scrapeTaskItems}
      set state = ${outcome.success ? "success" : "failed"}, reason = ${reason}, updated_at = now()
      where task_id = ${taskKey} and roll_no = ${rollNo} and state = 'queued'
      returning 1
    )
    update ${scrapeTasks}
    set processed = processed + 1,
        success = success + ${outcome.success ? 1 : 0}::int,
        failed = failed + ${outcome.success ? 0 : 1}::int
    where task_id = ${taskKey} and exists (select 1 from item)
  `);
}

/**
 * Heartbeat, plus completion once nothing is queued. Matching the run token means a late call from
 * an older run cannot complete a task that a retry has just refilled.
 */
async function finishIfDrained(taskKey: string, runId: string) {
  await db.execute(sql`
    update ${scrapeTasks}
    set last_heartbeat = now(),
        status = case when exists (
          select 1 from scrape_task_items i where i.task_id = ${taskKey} and i.state = 'queued'
        ) then status else ${TASK_STATUS.COMPLETED} end,
        end_time = case when exists (
          select 1 from scrape_task_items i where i.task_id = ${taskKey} and i.state = 'queued'
        ) then end_time else now() end
    where task_id = ${taskKey} and status = ${TASK_STATUS.SCRAPING} and locked_by = ${runId}
  `);
}

/**
 * Scrapes one message's rolls. Safe to replay: rolls no longer queued are skipped, so a retry after
 * a CPU-limit kill only does what is left. A stopped, deleted or superseded run leaves its rolls
 * queued.
 */
export async function consumeMessage({
  taskKey,
  runId,
  rollNos,
}: ScrapeMessage) {
  const [task] = await db
    .select({ status: scrapeTasks.status, runId: scrapeTasks.lockedBy })
    .from(scrapeTasks)
    .where(eq(scrapeTasks.taskId, taskKey))
    .limit(1);
  if (task?.status !== TASK_STATUS.SCRAPING || task.runId !== runId) return;

  const pending = await db
    .select({ rollNo: scrapeTaskItems.rollNo })
    .from(scrapeTaskItems)
    .where(
      and(
        eq(scrapeTaskItems.taskId, taskKey),
        eq(scrapeTaskItems.state, "queued"),
        inArray(scrapeTaskItems.rollNo, rollNos)
      )
    )
    .orderBy(asc(scrapeTaskItems.position));

  for (const { rollNo } of pending) {
    const outcome = await scrapeAndSaveResult(rollNo);
    // Not the roll's fault: leave it queued and let the queue retry the message later.
    if (outcome.code === "COLLEGE_SITE_DOWN") {
      throw new ScrapeError("COLLEGE_SITE_DOWN", outcome.error ?? undefined);
    }
    await recordOutcome(taskKey, rollNo, outcome);
  }
  await finishIfDrained(taskKey, runId);
}
