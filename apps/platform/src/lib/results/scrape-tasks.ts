import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "~/db/connect";
import { type ScrapeTaskRow, scrapeTaskItems, scrapeTasks } from "~/db/schema";
import type { TaskData } from "~/features/[moderator]/(admin)/result/scraping/types";

const MAX_ERRORS = 1000;
// Matches apps/server STALL_AFTER_MINUTES: consumers touch last_heartbeat once per queue message.
const STALL_AFTER_MS = 10 * 60_000;

// Decision (architecture): apps/server (a Worker) only queues jobs. Reading, stopping and deleting
// tasks happen here against Postgres, so the console needs no stream and no extra hop.
async function toTaskData(tasks: ScrapeTaskRow[]): Promise<TaskData[]> {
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

  const now = Date.now();
  return tasks.map((t) => {
    const list = lists.get(t.taskId);
    const beat = t.lastHeartbeat?.getTime() ?? t.startTime.getTime();
    // Counters come from the same item read as the lists: the task row is read earlier, and a
    // consumer commit in between would pair old counters with newer lists.
    const success = list?.successfulRollNos.length ?? 0;
    const failed = list?.failedRollNos.length ?? 0;
    const fromItems = success + failed + (list?.queue.length ?? 0) > 0;
    return {
      _id: t.id,
      taskId: t.taskId,
      list_type: t.listType,
      status: t.status,
      processable: t.processable,
      processed: fromItems ? success + failed : t.processed,
      success: fromItems ? success : t.success,
      failed: fromItems ? failed : t.failed,
      startTime: t.startTime.toISOString(),
      endTime: t.endTime?.toISOString() ?? null,
      stalled: t.status === "scraping" && now - beat > STALL_AFTER_MS,
      queue: list?.queue ?? [],
      successfulRollNos: list?.successfulRollNos ?? [],
      failedRollNos: list?.failedRollNos ?? [],
      data: (list?.data ?? []).slice(-MAX_ERRORS),
    };
  });
}

export async function listScrapeTaskData(limit = 20) {
  const tasks = await db
    .select()
    .from(scrapeTasks)
    .orderBy(desc(scrapeTasks.startTime))
    .limit(limit);
  return toTaskData(tasks);
}

export async function getScrapeTaskData(id: string) {
  const tasks = await db
    .select()
    .from(scrapeTasks)
    .where(eq(scrapeTasks.id, id))
    .limit(1);
  const [task] = await toTaskData(tasks);
  return task ?? null;
}

/** Consumers check the status before each message, so queued rolls stay queued for a resume. */
export async function stopScrapeTaskRow(id: string) {
  await db
    .update(scrapeTasks)
    .set({ status: "cancelled" })
    .where(and(eq(scrapeTasks.id, id), eq(scrapeTasks.status, "scraping")));
}

/** Items go with their task (on delete cascade); in-flight messages for it are then skipped. */
export async function deleteScrapeTaskRow(id: string) {
  await db.delete(scrapeTasks).where(eq(scrapeTasks.id, id));
}

export async function clearScrapeTaskRows() {
  await db.delete(scrapeTasks).where(sql`true`);
}
