import { createServerFn } from "@tanstack/react-start";

import { sql } from "drizzle-orm";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import { results } from "~/db/schema";
import { serverFetch } from "~/lib/fetch-server";
import {
  clearScrapeTaskRows,
  deleteScrapeTaskRow,
  getScrapeTaskData,
  listScrapeTaskData,
  stopScrapeTaskRow,
} from "~/lib/results/scrape-tasks";
import { assertAdmin, guarded, upstreamFailure } from "../guard";
import { LIST_TYPE } from "./types";

const listScrapeTasksServerFn = createServerFn({ method: "POST" }).handler(
  async () =>
    guarded("Couldn't load scrape history", () => listScrapeTaskData())
);

export const listScrapeTasks = async () => {
  const result = await listScrapeTasksServerFn();
  return result;
};

const getScrapeTaskServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [taskId] }) =>
    guarded("Couldn't load the task", async () => {
      if (!isEntityId(taskId)) throw new Error("Invalid task id.");
      return getScrapeTaskData(taskId);
    })
  );

/** Polled by the console while a task runs; null once the task is deleted. */
export const getScrapeTask = async (taskId: string) => {
  const result = await getScrapeTaskServerFn({ data: [taskId] });
  return result;
};

const startScrapeTaskServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [listType] }) =>
    guarded("Couldn't start the scrape", async () => {
      if (!Object.values(LIST_TYPE).includes(listType as never)) {
        throw new Error("Unknown list type.");
      }
      const { data, error } = await serverFetch<{ data: { id: string } }>(
        "/api/results/tasks",
        { method: "POST", body: { list_type: listType } }
      );
      if (error) throw upstreamFailure(error, "Couldn't start the scrape");
      const id = data?.data?.id;
      if (!id) throw new Error("The results server didn't return a task.");
      return getScrapeTaskData(id);
    })
  );

export const startScrapeTask = async (listType: string) => {
  const result = await startScrapeTaskServerFn({ data: [listType] });
  return result;
};

const requeueScrapeTaskServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, "resume" | "retry"])
  .handler(async ({ data: [taskId, mode] }) =>
    guarded("Couldn't queue the task again", async () => {
      if (!isEntityId(taskId)) throw new Error("Invalid task id.");
      if (mode !== "resume" && mode !== "retry")
        throw new Error("Invalid mode.");
      const { error } = await serverFetch("/api/results/tasks/:id/requeue", {
        method: "POST",
        params: { id: taskId },
        body: { mode },
      });
      if (error) throw upstreamFailure(error, "Couldn't queue the task again");
      return getScrapeTaskData(taskId);
    })
  );

export const requeueScrapeTask = async (
  taskId: string,
  mode: "resume" | "retry"
) => {
  const result = await requeueScrapeTaskServerFn({ data: [taskId, mode] });
  return result;
};

const stopScrapeTaskServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [taskId] }) =>
    guarded("Couldn't stop the task", async () => {
      if (!isEntityId(taskId)) throw new Error("Invalid task id.");
      await stopScrapeTaskRow(taskId);
      return getScrapeTaskData(taskId);
    })
  );

export const stopScrapeTask = async (taskId: string) => {
  const result = await stopScrapeTaskServerFn({ data: [taskId] });
  return result;
};

const deleteScrapeTaskServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [taskId] }) =>
    guarded("Couldn't delete that task log", async () => {
      if (!isEntityId(taskId)) throw new Error("Invalid task id.");
      await deleteScrapeTaskRow(taskId);
      return taskId;
    })
  );

export const deleteScrapeTask = async (taskId: string) => {
  const result = await deleteScrapeTaskServerFn({ data: [taskId] });
  return result;
};

const clearScrapeTasksServerFn = createServerFn({ method: "POST" }).handler(
  async () =>
    guarded("Couldn't clear the history", async () => {
      await clearScrapeTaskRows();
      return true;
    })
);

export const clearScrapeTasks = async () => {
  const result = await clearScrapeTasksServerFn();
  return result;
};

/** Queue sizes apps/server would build, from the same filters as its getListOfRollNos. */
const getScrapeEstimatesServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<Record<string, number | null>> => {
    await assertAdmin();
    try {
      const [row] = await db
        .select({
          all: sql<number>`count(*)::int`,
          backlog: sql<number>`(count(*) filter (where ${results.hasBacklog}))::int`,
          newSemester: sql<number>`(count(*) filter (where ${results.semesterCount} < case ${results.programme}
            when 'B.Tech' then 8 when 'B.Arch' then 10 when 'Dual Degree' then 12 else 0 end))::int`,
          dualDegree: sql<number>`(count(*) filter (where ${results.programme} = 'Dual Degree' and ${results.semesterCount} > 6))::int`,
          freshers: sql<number>`(count(*) filter (where ${results.batch} = (select max(batch) from results) and ${results.semesterCount} <= 1))::int`,
        })
        .from(results);
      return {
        [LIST_TYPE.ALL]: row.all,
        [LIST_TYPE.FULL_RESET]: row.all,
        [LIST_TYPE.BACKLOG]: row.backlog,
        [LIST_TYPE.NEW_SEMESTER]: row.newSemester,
        [LIST_TYPE.DUAL_DEGREE]: row.dualDegree,
        [LIST_TYPE.FRESHERS]: row.freshers,
        [LIST_TYPE.NEW_BATCH]: null,
      };
    } catch (err) {
      // Estimates are a hint; a database outage shouldn't take the scraper down with it.
      console.error("Scrape estimates: database unreachable", err);
      return Object.fromEntries(
        Object.values(LIST_TYPE).map((type) => [type, null])
      );
    }
  }
);

export const getScrapeEstimates = async () => {
  const result = await getScrapeEstimatesServerFn();
  return result;
};
