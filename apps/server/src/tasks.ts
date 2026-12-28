import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import {
  LIST_TYPE,
  type listType,
  TASK_STATUS,
} from "./constants/result_scraping";
import { db } from "./db";
import { scrapeTaskItems, scrapeTasks } from "./db/schema";
import type { Bindings, ScrapeMessage } from "./env";
import { getListOfRollNos, scrapeAndSaveResult } from "./lib/result_utils";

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

const rollsPerMessage = (env: Bindings) => {
  const n = Number.parseInt(env.ROLLS_PER_MESSAGE ?? "", 10);
  return Number.isInteger(n) && n > 0 ? n : 2;
};

/** One running task at a time keeps the college site load and the daily queue quota predictable. */
async function assertNoOtherActiveTask(exceptTaskKey?: string) {
  const [active] = await db
    .select({ taskId: scrapeTasks.taskId })
    .from(scrapeTasks)
    .where(
      and(
        eq(scrapeTasks.status, TASK_STATUS.SCRAPING),
        sql`${scrapeTasks.lastHeartbeat} > now() - ${STALL_AFTER_MINUTES} * interval '1 minute'`,
        exceptTaskKey ? ne(scrapeTasks.taskId, exceptTaskKey) : undefined
      )
    )
    .limit(1);
  if (active) {
    throw new TaskError(
      "Another scrape is still running. Stop it or wait for it to finish.",
      409
    );
  }
}

/** Sends the rolls in queue order; on failure the task is parked so a resume can re-send them. */
async function enqueue(env: Bindings, taskKey: string, rollNos: string[]) {
  const size = rollsPerMessage(env);
  const messages: { body: ScrapeMessage }[] = [];
  for (let i = 0; i < rollNos.length; i += size) {
    messages.push({ body: { taskKey, rollNos: rollNos.slice(i, i + size) } });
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
      .where(eq(scrapeTasks.taskId, taskKey));
    // Workers Free includes 10k queue operations a day (3 per message).
    throw new TaskError(
      "The queue refused the job, likely the daily free quota. Resume the task tomorrow.",
      503
    );
  }
}

export async function createTask(env: Bindings, list: unknown) {
  if (!isListType(list)) throw new TaskError("Unknown list type");
  await assertNoOtherActiveTask();
  const rollNos = Array.from(await getListOfRollNos(list));
  if (rollNos.length === 0) throw new TaskError("No roll numbers found");

  const taskKey = `scrape:${list}:${Date.now()}`;
  const itemInserts = [];
  for (let i = 0; i < rollNos.length; i += ITEM_INSERT_CHUNK) {
    itemInserts.push(
      db.insert(scrapeTaskItems).values(
        rollNos.slice(i, i + ITEM_INSERT_CHUNK).map((rollNo, j) => ({
          taskId: taskKey,
          rollNo,
          position: i + j,
        }))
      )
    );
  }
  // neon-http batches run in one transaction, so items never exist without their task.
  const [[task]] = await db.batch([
    db
      .insert(scrapeTasks)
      .values({
        taskId: taskKey,
        listType: list,
        status: TASK_STATUS.SCRAPING,
        processable: rollNos.length,
        lastHeartbeat: sql`now()`,
      })
      .returning({ id: scrapeTasks.id }),
    ...itemInserts,
  ]);
  await enqueue(env, taskKey, rollNos);
  return { id: task.id, queued: rollNos.length };
}

/** Resume re-sends what is still queued; retry first moves failed items back into the queue. */
export async function requeueTask(env: Bindings, id: string, mode: unknown) {
  if (mode !== "resume" && mode !== "retry") {
    throw new TaskError("Mode must be resume or retry");
  }
  const [task] = await db
    .select({ taskId: scrapeTasks.taskId })
    .from(scrapeTasks)
    .where(eq(scrapeTasks.id, id))
    .limit(1);
  if (!task) throw new TaskError("Task not found", 404);
  await assertNoOtherActiveTask(task.taskId);

  // Counters drop by the requeued count, so processed never runs past processable.
  await db.execute(sql`
    with requeued as (
      update ${scrapeTaskItems}
      set state = 'queued', reason = null, updated_at = now()
      where task_id = ${task.taskId} and state = 'failed' and ${mode === "retry"}
      returning 1
    ), n as (select count(*)::int as c from requeued)
    update ${scrapeTasks}
    set status = ${TASK_STATUS.SCRAPING}, end_time = null, last_heartbeat = now(),
        processed = processed - (select c from n), failed = failed - (select c from n)
    where task_id = ${task.taskId}
  `);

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
    await finishIfDrained(task.taskId);
    return { id, queued: 0 };
  }
  await enqueue(
    env,
    task.taskId,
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

/** Heartbeat, plus completion once nothing is queued. Only touches a task that is still running. */
async function finishIfDrained(taskKey: string) {
  await db.execute(sql`
    update ${scrapeTasks}
    set last_heartbeat = now(),
        status = case when exists (
          select 1 from scrape_task_items i where i.task_id = ${taskKey} and i.state = 'queued'
        ) then status else ${TASK_STATUS.COMPLETED} end,
        end_time = case when exists (
          select 1 from scrape_task_items i where i.task_id = ${taskKey} and i.state = 'queued'
        ) then end_time else now() end
    where task_id = ${taskKey} and status = ${TASK_STATUS.SCRAPING}
  `);
}

/**
 * Scrapes one message's rolls. Safe to replay: rolls no longer queued are skipped, so a retry after
 * a CPU-limit kill only does what is left. A stopped or deleted task leaves its rolls queued.
 */
export async function consumeMessage({ taskKey, rollNos }: ScrapeMessage) {
  const [task] = await db
    .select({ status: scrapeTasks.status })
    .from(scrapeTasks)
    .where(eq(scrapeTasks.taskId, taskKey))
    .limit(1);
  if (task?.status !== TASK_STATUS.SCRAPING) return;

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
    await recordOutcome(taskKey, rollNo, await scrapeAndSaveResult(rollNo));
  }
  await finishIfDrained(taskKey);
}
