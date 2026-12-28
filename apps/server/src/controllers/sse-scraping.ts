import crypto from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import type { Request, Response } from "express";
import {
  EVENTS,
  LIST_TYPE,
  TASK_STATUS,
  type listType,
} from "../constants/result_scraping";
import { db } from "../db";
import { isEntityId } from "../db/ids";
import { type ScrapeTaskRow, scrapeTaskItems, scrapeTasks } from "../db/schema";
import { getListOfRollNos, scrapeAndSaveResult } from "../lib/result_utils";
import { sleep } from "../lib/utils";
import { clientKey } from "../utils/rate-limit";

// Lower batch size ensures we send updates more frequently to keep connection alive
const BATCH_SIZE = 5;
const MAX_ERRORS = 1000;
// Tighter lock window so users can retry faster if the server crashes hard
const LOCK_TTL_MS = 30_000;
const HEARTBEAT_INTERVAL_MS = 10_000;
const KEEP_ALIVE_INTERVAL_MS = 10_000;
const ITEM_INSERT_CHUNK = 1000;

/** The task payload the platform console reads; unchanged from the Mongo log document. */
export type taskDataType = {
  processable: number;
  processed: number;
  failed: number;
  success: number;
  data: { roll_no: string; reason: string }[];
  startTime: Date;
  endTime: Date | null;
  lockedBy?: string | null;
  lockExpiresAt?: Date | null;
  lastHeartbeat?: Date | null;
  status: string;
  successfulRollNos: string[];
  failedRollNos: string[];
  queue: string[];
  list_type: listType | string;
  taskId: string;
  _id: string;
};

type FlushableResponse = Response & { flush?: () => void };

const sendEvent = (
  res: Response,
  event: string,
  payload: { data: taskDataType | null; error?: string | null }
) => {
  try {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
    (res as FlushableResponse).flush?.();
  } catch {
    // client disconnected
  }
};

const sendKeepAlive = (res: Response) => {
  try {
    res.write(": keep-alive\n\n");
    (res as FlushableResponse).flush?.();
  } catch {}
};

const activeSSEConnections = new Map<string, Response>();

/** Errors whose message is written for the admin; anything else is reported generically. */
class TaskError extends Error {}

// Express parses `?id[$ne]=x` into an object, so query params must be checked to be plain strings.
const queryString = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

type Stream = {
  res: Response;
  workerId: string;
  /** scrape_tasks.id, the `_id` the console sends back. */
  taskId: string | null;
  alive: boolean;
};

const lockExpiry = sql`now() + ${LOCK_TTL_MS} * interval '1 millisecond'`;

/** Rebuilds the old log shape from task rows and their items (queue order by position). */
async function loadTaskData(tasks: ScrapeTaskRow[]): Promise<taskDataType[]> {
  if (tasks.length === 0) return [];
  const items = await db
    .select({
      taskId: scrapeTaskItems.taskId,
      rollNo: scrapeTaskItems.rollNo,
      state: scrapeTaskItems.state,
      reason: scrapeTaskItems.reason,
    })
    .from(scrapeTaskItems)
    .where(
      inArray(
        scrapeTaskItems.taskId,
        tasks.map((t) => t.taskId)
      )
    )
    .orderBy(asc(scrapeTaskItems.position));

  const lists = new Map(
    tasks.map((t) => [
      t.taskId,
      {
        queue: [] as string[],
        successfulRollNos: [] as string[],
        failedRollNos: [] as string[],
        data: [] as { roll_no: string; reason: string }[],
      },
    ])
  );
  for (const item of items) {
    const list = lists.get(item.taskId);
    if (!list) continue;
    if (item.state === "queued") list.queue.push(item.rollNo);
    else if (item.state === "success") list.successfulRollNos.push(item.rollNo);
    else list.failedRollNos.push(item.rollNo);
    if (item.reason)
      list.data.push({ roll_no: item.rollNo, reason: item.reason });
  }

  return tasks.map((t) => {
    const list = lists.get(t.taskId);
    return {
      _id: t.id,
      taskId: t.taskId,
      list_type: t.listType,
      status: t.status,
      processable: t.processable,
      processed: t.processed,
      success: t.success,
      failed: t.failed,
      startTime: t.startTime,
      endTime: t.endTime,
      lockedBy: t.lockedBy,
      lockExpiresAt: t.lockExpiresAt,
      lastHeartbeat: t.lastHeartbeat,
      queue: list?.queue ?? [],
      successfulRollNos: list?.successfulRollNos ?? [],
      failedRollNos: list?.failedRollNos ?? [],
      data: (list?.data ?? []).slice(-MAX_ERRORS),
    };
  });
}

/** Handles the non-streaming actions. Returns false when the action opens a stream. */
async function handleQuickAction(
  req: Request,
  res: Response,
  actionType: string
): Promise<boolean> {
  if (actionType === EVENTS.TASK_GET_LIST) {
    const tasks = await db
      .select()
      .from(scrapeTasks)
      .orderBy(desc(scrapeTasks.startTime))
      .limit(20);
    res.status(200).json({ data: await loadTaskData(tasks), error: null });
    return true;
  }
  if (actionType === EVENTS.TASK_CLEAR_ALL) {
    // Items go with their task (on delete cascade).
    await db.delete(scrapeTasks);
    res.status(200).json({ data: [], error: null });
    return true;
  }
  if (actionType === EVENTS.TASK_DELETE) {
    const deleteTaskId = queryString(req.query.deleteTaskId);
    if (!deleteTaskId || !isEntityId(deleteTaskId)) {
      res
        .status(400)
        .json({ data: null, error: "A valid task id is required" });
      return true;
    }
    await db.delete(scrapeTasks).where(eq(scrapeTasks.id, deleteTaskId));
    res.status(200).json({ data: [], error: null });
    return true;
  }
  return false;
}

/** Lease CAS: free, already ours, or expired. Null when another worker holds it. */
async function acquireLock(id: string, workerId: string) {
  const [row] = await db
    .update(scrapeTasks)
    .set({
      lockedBy: workerId,
      lockExpiresAt: lockExpiry,
      lastHeartbeat: sql`now()`,
      status: TASK_STATUS.SCRAPING,
    })
    .where(
      and(
        eq(scrapeTasks.id, id),
        or(
          isNull(scrapeTasks.lockedBy),
          eq(scrapeTasks.lockedBy, workerId),
          lt(scrapeTasks.lockExpiresAt, sql`now()`)
        )
      )
    )
    .returning();
  return row ?? null;
}

type Initialized = {
  taskData: taskDataType;
  taskKey: string;
  rollQueue: string[];
} | null;

/** Loads a paused or failed task and locks it before touching its queue. Null when locked elsewhere. */
async function resumeTask(
  stream: Stream,
  actionType: string,
  taskResumeId: string | undefined
): Promise<Initialized> {
  if (!taskResumeId) throw new TaskError("Task ID missing for resume");
  const [exists] = await db
    .select({ id: scrapeTasks.id })
    .from(scrapeTasks)
    .where(eq(scrapeTasks.id, taskResumeId))
    .limit(1);
  if (!exists) throw new TaskError("Task not found");
  stream.taskId = taskResumeId;

  const locked = await acquireLock(taskResumeId, stream.workerId);
  if (!locked) return null;

  let rollQueue: string[];
  if (actionType === EVENTS.TASK_RETRY_FAILED) {
    // Only the failed items run, so the console's retry total (failedRollNos) stays right.
    // Items still queued from an earlier stop stay queued for a later resume.
    const requeued = await db
      .update(scrapeTaskItems)
      .set({ state: "queued", updatedAt: new Date() })
      .where(
        and(
          eq(scrapeTaskItems.taskId, locked.taskId),
          eq(scrapeTaskItems.state, "failed")
        )
      )
      .returning({
        rollNo: scrapeTaskItems.rollNo,
        position: scrapeTaskItems.position,
      });
    rollQueue = requeued
      .sort((a, b) => a.position - b.position)
      .map((r) => r.rollNo);
  } else {
    // A resume continues from the lowest position still queued.
    const queued = await db
      .select({ rollNo: scrapeTaskItems.rollNo })
      .from(scrapeTaskItems)
      .where(
        and(
          eq(scrapeTaskItems.taskId, locked.taskId),
          eq(scrapeTaskItems.state, "queued")
        )
      )
      .orderBy(asc(scrapeTaskItems.position));
    rollQueue = queued.map((r) => r.rollNo);
  }

  const [task] = await loadTaskData([locked]);
  const { lockedBy, lockExpiresAt, lastHeartbeat, ...rest } = task;
  const taskData: taskDataType = {
    ...rest,
    status: TASK_STATUS.SCRAPING,
    endTime: null,
    queue: rollQueue,
  };
  return { taskData, taskKey: locked.taskId, rollQueue };
}

async function createTask(
  stream: Stream,
  list_type: string
): Promise<Initialized> {
  const rollQueue = Array.from(await getListOfRollNos(list_type as listType));
  if (rollQueue.length === 0) throw new TaskError("No roll numbers found");

  const taskKey = `scrape:${list_type}:${Date.now()}`;
  // Created already locked, so no other worker can pick it up in between.
  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(scrapeTasks)
      .values({
        taskId: taskKey,
        listType: list_type,
        status: TASK_STATUS.SCRAPING,
        processable: rollQueue.length,
        lockedBy: stream.workerId,
        lockExpiresAt: lockExpiry,
        lastHeartbeat: sql`now()`,
      })
      .returning();
    for (let i = 0; i < rollQueue.length; i += ITEM_INSERT_CHUNK) {
      await tx.insert(scrapeTaskItems).values(
        rollQueue.slice(i, i + ITEM_INSERT_CHUNK).map((rollNo, j) => ({
          taskId: taskKey,
          rollNo,
          position: i + j,
        }))
      );
    }
    return row;
  });
  stream.taskId = created.id;
  const taskData: taskDataType = {
    _id: created.id,
    taskId: taskKey,
    list_type,
    status: TASK_STATUS.SCRAPING,
    startTime: created.startTime,
    endTime: null,
    processable: rollQueue.length,
    processed: 0,
    success: 0,
    failed: 0,
    queue: rollQueue,
    successfulRollNos: [],
    failedRollNos: [],
    data: [],
  };
  return { taskData, taskKey, rollQueue };
}

/** Item state and task counters in one statement; an item already recorded is not counted twice. */
async function recordOutcome(
  taskKey: string,
  rollNo: string,
  outcome: PromiseSettledResult<Awaited<ReturnType<typeof scrapeAndSaveResult>>>
): Promise<boolean> {
  const isSuccess = Boolean(
    outcome.status === "fulfilled" && outcome.value?.success
  );
  const reason = isSuccess
    ? null
    : outcome.status === "rejected"
      ? String(outcome.reason)
      : outcome.value?.error || "Unknown error";
  await db.execute(sql`
    with item as (
      update ${scrapeTaskItems}
      set state = ${isSuccess ? "success" : "failed"}, reason = ${reason}, updated_at = now()
      where task_id = ${taskKey} and roll_no = ${rollNo} and state = 'queued'
      returning 1
    )
    update ${scrapeTasks}
    set processed = processed + 1,
        success = success + ${isSuccess ? 1 : 0}::int,
        failed = failed + ${isSuccess ? 0 : 1}::int
    where task_id = ${taskKey} and exists (select 1 from item)
  `);
  return isSuccess;
}

async function processQueue(
  stream: Stream,
  taskKey: string,
  taskData: taskDataType,
  rollQueue: string[]
) {
  for (let i = 0; i < rollQueue.length; i += BATCH_SIZE) {
    if (!stream.alive) break;

    const batch = rollQueue.slice(i, i + BATCH_SIZE);
    const outcomes = await Promise.allSettled(
      batch.map((roll) => scrapeAndSaveResult(roll))
    );

    for (let j = 0; j < outcomes.length; j++) {
      if (await recordOutcome(taskKey, batch[j], outcomes[j])) {
        taskData.success++;
      } else {
        taskData.failed++;
      }
      taskData.processed++;
      // A tick per item keeps proxies from timing out while a slow batch runs.
      sendKeepAlive(stream.res);
    }

    taskData.queue = rollQueue.slice(i + BATCH_SIZE);
    sendEvent(stream.res, "task_status", { data: taskData, error: null });
    await sleep(500);
  }
}

export async function resultScrapingSSEHandler(req: Request, res: Response) {
  const list_type = queryString(req.query.list_type) || LIST_TYPE.BACKLOG;
  const actionType = queryString(req.query.action);
  const task_resume_id = queryString(req.query.task_resume_id);

  if (
    !actionType ||
    !Object.values(EVENTS).includes(
      actionType as (typeof EVENTS)[keyof typeof EVENTS]
    )
  ) {
    return res.status(400).json({ data: null, error: "Invalid action type" });
  }
  if (task_resume_id !== undefined && !isEntityId(task_resume_id)) {
    return res.status(400).json({ data: null, error: "Invalid task id" });
  }

  try {
    if (await handleQuickAction(req, res, actionType)) return;
  } catch (err) {
    console.error("Scrape task action failed:", err);
    return res
      .status(500)
      .json({ data: null, error: "The scrape task store is unavailable" });
  }

  const client = clientKey(req);
  if (!client) return res.status(400).send("IP identification failed");

  // One stream per client, so a second tab can't run a parallel scrape.
  if (activeSSEConnections.has(client)) {
    return res
      .status(429)
      .json({ error: "Connection limit reached. Close other tabs." });
  }
  activeSSEConnections.set(client, res);

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no", // Disable Nginx buffering
  });
  res.write("\n");

  const stream: Stream = {
    res,
    workerId: `${process.pid}:${crypto.randomUUID()}`,
    taskId: null,
    alive: true,
  };
  let heartbeatHandle: NodeJS.Timeout | null = null;

  // Runs on disconnect and again in finally, so a task created after an early disconnect is released.
  const cleanup = async () => {
    stream.alive = false;
    if (heartbeatHandle) clearInterval(heartbeatHandle);
    // A newer stream from the same client may already hold the slot.
    if (activeSSEConnections.get(client) === res) {
      activeSSEConnections.delete(client);
    }
    if (!stream.taskId) return;
    // Only matches while we still hold the lock, so a completed task is left alone.
    await db
      .update(scrapeTasks)
      .set({
        lockedBy: null,
        lockExpiresAt: null,
        status: TASK_STATUS.CANCELLED,
      })
      .where(
        and(
          eq(scrapeTasks.id, stream.taskId),
          eq(scrapeTasks.lockedBy, stream.workerId)
        )
      )
      .catch(console.error);
  };

  // res "close" fires on client disconnect; req "close" can fire as soon as the body is read.
  res.on("close", cleanup);

  const keepAliveLoop = setInterval(() => {
    if (!stream.alive) {
      clearInterval(keepAliveLoop);
      return;
    }
    sendKeepAlive(res);
  }, KEEP_ALIVE_INTERVAL_MS);

  try {
    let initialized: Initialized;
    if (
      actionType === EVENTS.TASK_PAUSED_RESUME ||
      actionType === EVENTS.TASK_RETRY_FAILED
    ) {
      initialized = await resumeTask(stream, actionType, task_resume_id);
    } else if (actionType === EVENTS.STREAM_SCRAPING) {
      initialized = await createTask(stream, list_type);
    } else {
      throw new TaskError("Initialization failed");
    }

    if (!initialized) {
      sendEvent(res, "error", {
        data: null,
        error: "Task is locked by another worker. Please wait.",
      });
      res.end();
      return;
    }
    const taskId = stream.taskId;
    if (!taskId) throw new TaskError("Initialization failed");
    const { taskData, taskKey, rollQueue } = initialized;

    sendEvent(res, "task_status", { data: taskData, error: null });

    heartbeatHandle = setInterval(() => {
      db.update(scrapeTasks)
        .set({ lockExpiresAt: lockExpiry, lastHeartbeat: sql`now()` })
        .where(
          and(
            eq(scrapeTasks.id, taskId),
            eq(scrapeTasks.lockedBy, stream.workerId)
          )
        )
        .catch(() => {}); // Suppress errors if task deleted
    }, HEARTBEAT_INTERVAL_MS);

    await processQueue(stream, taskKey, taskData, rollQueue);

    if (stream.alive) {
      // Items queued before a retry-failed run are still queued; leave the task resumable.
      const [finished] = await db
        .update(scrapeTasks)
        .set({
          // Qualified by hand: drizzle renders bare column names inside UPDATE ... SET.
          status: sql`case when exists (
            select 1 from scrape_task_items i
            where i.task_id = scrape_tasks.task_id and i.state = 'queued'
          ) then ${TASK_STATUS.CANCELLED} else ${TASK_STATUS.COMPLETED} end`,
          endTime: sql`now()`,
          lockedBy: null,
          lockExpiresAt: null,
        })
        .where(
          and(
            eq(scrapeTasks.id, taskId),
            eq(scrapeTasks.lockedBy, stream.workerId)
          )
        )
        .returning({ status: scrapeTasks.status });

      taskData.status = finished?.status ?? TASK_STATUS.COMPLETED;
      taskData.queue = [];
      sendEvent(res, "task_status", { data: taskData, error: null });
      res.end();
    }
  } catch (error) {
    console.error("Scraping Error:", error);
    const message =
      error instanceof TaskError
        ? error.message
        : "The scrape stopped on a server error. Resume it to continue.";
    sendEvent(res, "error", { data: null, error: message });
    res.end();
  } finally {
    clearInterval(keepAliveLoop);
    await cleanup();
  }
}
