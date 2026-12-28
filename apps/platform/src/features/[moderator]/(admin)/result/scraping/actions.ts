import { createServerFn } from "@tanstack/react-start";

import { sql } from "drizzle-orm";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import { results } from "~/db/schema";
import { serverFetch } from "~/lib/fetch-server";
import { assertAdmin, guarded, upstreamFailure } from "../guard";
import { EVENTS, LIST_TYPE, type TaskData } from "./types";

const TASKS_PATH = "/api/results/scrape-sse";

const listScrapeTasksServerFn = createServerFn({ method: "POST" }).handler(
  async () => {
    return guarded("Couldn't load scrape history", async () => {
      const { data, error } = await serverFetch<{ data: TaskData[] }>(
        `${TASKS_PATH}?action=${EVENTS.TASK_GET_LIST}`
      );
      if (error) throw upstreamFailure(error, "Couldn't load scrape history");
      return data?.data ?? [];
    });
  }
);

export const listScrapeTasks = async () => {
  const result = await listScrapeTasksServerFn();
  return result;
};

const deleteScrapeTaskServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [taskId] }) => {
    return guarded("Couldn't delete that task log", async () => {
      if (!isEntityId(taskId)) throw new Error("Invalid task id.");
      const { error } = await serverFetch(
        `${TASKS_PATH}?action=${EVENTS.TASK_DELETE}&deleteTaskId=${taskId}`
      );
      if (error) throw upstreamFailure(error, "Couldn't delete that task log");
      return taskId;
    });
  });

export const deleteScrapeTask = async (taskId: string) => {
  const result = await deleteScrapeTaskServerFn({ data: [taskId] });
  return result;
};

const clearScrapeTasksServerFn = createServerFn({ method: "POST" }).handler(
  async () => {
    return guarded("Couldn't clear the history", async () => {
      const { error } = await serverFetch(
        `${TASKS_PATH}?action=${EVENTS.TASK_CLEAR_ALL}`
      );
      if (error) throw upstreamFailure(error, "Couldn't clear the history");
      return true;
    });
  }
);

export const clearScrapeTasks = async () => {
  const result = await clearScrapeTasksServerFn();
  return result;
};

/** Queue sizes the server would build, from the same filters as apps/server getListOfRollNos. */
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
