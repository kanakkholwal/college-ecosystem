import { createServerFn } from "@tanstack/react-start";

import type { PipelineStage } from "mongoose";
import { isObjectIdString } from "~/constants/hostel_n_outpass";
import dbConnect from "~/lib/dbConnect";
import { serverFetch } from "~/lib/fetch-server";
import ResultModel from "~/models/result";
import { serialize } from "~/utils/serialize";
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
      return serialize<TaskData[]>(data?.data ?? []);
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
      if (!isObjectIdString(taskId)) throw new Error("Invalid task id.");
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

const semesterCount = { $size: { $ifNull: ["$semesters", []] } };

const semesterCase = (programme: string, semesters: number) => ({
  case: { $eq: ["$programme", programme] },
  // biome-ignore lint/suspicious/noThenProperty: MongoDB $switch requires a `then` key
  then: semesters,
});

async function latestBatch() {
  const [row] = await ResultModel.aggregate<{ maxBatch: number }>([
    { $group: { _id: null, maxBatch: { $max: "$batch" } } },
  ] as PipelineStage[]);
  return row?.maxBatch ?? null;
}

/** Queue sizes the server would build, from the same filters as apps/server getListOfRollNos. */
const getScrapeEstimatesServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<Record<string, number | null>> => {
    await assertAdmin();
    const unknown = Object.fromEntries(
      Object.values(LIST_TYPE).map((type) => [type, null])
    );
    // Estimates are a hint; a database outage shouldn't take the scraper down with it.
    const connected = await dbConnect().then(
      () => true,
      (err) => {
        console.error("Scrape estimates: database unreachable", err);
        return false;
      }
    );
    if (!connected) return unknown;
    const safe = (p: Promise<number>) => p.catch(() => null);
    const [all, backlog, newSemester, dualDegree, freshers] = await Promise.all(
      [
        safe(ResultModel.countDocuments()),
        safe(ResultModel.countDocuments({ "semesters.courses.cgpi": 0 })),
        safe(
          ResultModel.countDocuments({
            $expr: {
              $lt: [
                semesterCount,
                {
                  $switch: {
                    branches: [
                      semesterCase("B.Tech", 8),
                      semesterCase("B.Arch", 10),
                      semesterCase("Dual Degree", 12),
                    ],
                    default: 0,
                  },
                },
              ],
            },
          })
        ),
        safe(
          ResultModel.countDocuments({
            programme: "Dual Degree",
            $expr: { $gt: [semesterCount, 6] },
          })
        ),
        safe(
          latestBatch().then((batch) =>
            batch === null
              ? 0
              : ResultModel.countDocuments({
                  batch,
                  $expr: { $lte: [semesterCount, 1] },
                })
          )
        ),
      ]
    );
    return {
      [LIST_TYPE.ALL]: all,
      [LIST_TYPE.FULL_RESET]: all,
      [LIST_TYPE.BACKLOG]: backlog,
      [LIST_TYPE.NEW_SEMESTER]: newSemester,
      [LIST_TYPE.DUAL_DEGREE]: dualDegree,
      [LIST_TYPE.FRESHERS]: freshers,
      [LIST_TYPE.NEW_BATCH]: null,
    };
  }
);

export const getScrapeEstimates = async () => {
  const result = await getScrapeEstimatesServerFn();
  return result;
};
