import { createServerFn } from "@tanstack/react-start";

import { eq, sql } from "drizzle-orm";
import { isValidRollNumber } from "~/constants";
import { db } from "~/db/connect";
import { results } from "~/db/schema";
import { sendEmail } from "~/lib/email";
import {
  addResultFromSite as addStoredResultFromSite,
  batchResultsCsv,
  bulkRefreshResults,
  deleteResults,
  ScrapeFailure,
  updateResultFromSite,
} from "~/lib/results/admin";
import {
  assignBranchChanges,
  assignRanks,
  deleteAbnormalResults as deleteAbnormalRecords,
  findAbnormalResults,
} from "~/lib/results/ranking";
import type { ResultTypeWithId } from "~/lib/results/record";
import serverApis from "~/lib/server-apis/server";
import type { rawResultSchemaType } from "~/lib/server-apis/types";
import { appConfig } from "~/project.config";
import { guarded, ReportedError, unwrap, upstreamFailure } from "./guard";
import {
  academicYearLabel,
  parseRecipients,
  resultMailSubject,
} from "./mail-copy";

const getResultOverviewServerFn = createServerFn({ method: "POST" }).handler(
  async () => {
    return guarded("Couldn't load result totals", async () => {
      const [row] = await db
        .select({
          total: sql<number>`count(*)::int`,
          batches: sql<number>`count(distinct ${results.batch})::int`,
          branches: sql<number>`count(distinct ${results.branch})::int`,
          withFailedCourse: sql<number>`(count(*) filter (where ${results.hasBacklog}))::int`,
          lastUpdatedAt: sql<Date | null>`max(${results.updatedAt})`,
        })
        .from(results);
      return {
        total: row.total,
        batches: row.batches,
        branches: row.branches,
        withFailedCourse: row.withFailedCourse,
        lastUpdatedAt: row.lastUpdatedAt
          ? new Date(row.lastUpdatedAt).toISOString()
          : null,
      };
    });
  }
);

export const getResultOverview = async () => {
  const result = await getResultOverviewServerFn();
  return result;
};

const getAbnormalResultsServerFn = createServerFn({ method: "POST" }).handler(
  async () => {
    return guarded("Couldn't load flagged records", async () => {
      return findAbnormalResults();
    });
  }
);

export const getAbnormalResults = async () => {
  const result = await getAbnormalResultsServerFn();
  return result;
};

const deleteAbnormalResultsServerFn = createServerFn({
  method: "POST",
}).handler(async () => {
  return guarded("Couldn't delete flagged records", async () => {
    const outcome = await deleteAbnormalRecords();
    if (outcome.deletedCount === 0) {
      throw new ReportedError("No abnormal results found");
    }
    return outcome;
  });
});

export const deleteAbnormalResults = async () => {
  const result = await deleteAbnormalResultsServerFn();
  return result;
};

export type ResultSummary = {
  name: string;
  rollNo: string;
  branch: string;
  batch: number;
  programme: string;
  semesters: number;
  latestCgpi: number | null;
  collegeRank: number | null;
  updatedAt: string | null;
};

function summarise(
  result: rawResultSchemaType | ResultTypeWithId
): ResultSummary {
  return {
    name: result.name,
    rollNo: result.rollNo,
    branch: result.branch,
    batch: result.batch,
    programme: result.programme,
    semesters: result.semesters?.length ?? 0,
    latestCgpi: result.semesters?.at(-1)?.cgpi ?? null,
    collegeRank: "rank" in result ? (result.rank?.college ?? null) : null,
    updatedAt: result.updatedAt
      ? new Date(result.updatedAt).toISOString()
      : null,
  };
}

function normaliseRollNo(rollNo: string) {
  const value = rollNo.trim().toLowerCase();
  if (!isValidRollNumber(value)) {
    throw new Error(
      `"${rollNo}" isn't a roll number (expected e.g. 21bcs001).`
    );
  }
  return value;
}

/** Runs a step that scrapes through apps/server, reporting its failures like any other upstream error. */
async function scrapeStep<T>(fn: () => Promise<T>, fallback: string) {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ScrapeFailure) {
      throw upstreamFailure(
        { status: err.status ?? 500, message: err.message },
        fallback
      );
    }
    throw err;
  }
}

/** Reads the stored record; `null` means it isn't in the database yet. */
const findStoredResultServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [rollNo] }) => {
    return guarded("Couldn't look up that roll number", async () => {
      const value = normaliseRollNo(rollNo);
      const [row] = await db
        .select({
          name: results.name,
          rollNo: results.rollNo,
          branch: results.branch,
          batch: results.batch,
          programme: results.programme,
          semesterCount: results.semesterCount,
          latestCgpi: results.latestCgpi,
          rankCollege: results.rankCollege,
          updatedAt: results.updatedAt,
        })
        .from(results)
        .where(eq(results.rollNo, value))
        .limit(1);
      if (!row) return null;
      return {
        name: row.name,
        rollNo: row.rollNo,
        branch: row.branch,
        batch: row.batch,
        programme: row.programme,
        semesters: row.semesterCount,
        latestCgpi: row.semesterCount > 0 ? row.latestCgpi : null,
        collegeRank: row.rankCollege,
        updatedAt: row.updatedAt.toISOString(),
      } satisfies ResultSummary;
    });
  });

export const findStoredResult = async (rollNo: string) => {
  const result = await findStoredResultServerFn({ data: [rollNo] });
  return result;
};

/** Scrapes the college site without saving anything. */
const previewResultFromSiteServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [rollNo] }) => {
    return guarded("The college site didn't return a result", async () => {
      const res = await serverApis.results.getResultByRollNoFromSite(
        normaliseRollNo(rollNo)
      );
      return summarise(unwrap(res, "The college site didn't return a result"));
    });
  });

export const previewResultFromSite = async (rollNo: string) => {
  const result = await previewResultFromSiteServerFn({ data: [rollNo] });
  return result;
};

const addResultFromSiteServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [rollNo] }) => {
    return guarded("Couldn't add that result", async () => {
      const { record } = await scrapeStep(
        () => addStoredResultFromSite(normaliseRollNo(rollNo)),
        "Couldn't add that result"
      );
      return summarise(record);
    });
  });

export const addResultFromSite = async (rollNo: string) => {
  const result = await addResultFromSiteServerFn({ data: [rollNo] });
  return result;
};

const refreshStoredResultServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [rollNo] }) => {
    return guarded("Couldn't refresh that result", async () => {
      const record = await scrapeStep(
        () => updateResultFromSite(normaliseRollNo(rollNo)),
        "Couldn't refresh that result"
      );
      if (!record) throw new ReportedError("Result not found");
      return summarise(record);
    });
  });

export const refreshStoredResult = async (rollNo: string) => {
  const result = await refreshStoredResultServerFn({ data: [rollNo] });
  return result;
};

const deleteStoredResultServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [rollNo] }) => {
    return guarded("Couldn't delete that result", async () => {
      const { deletedCount } = await deleteResults([normaliseRollNo(rollNo)]);
      if (deletedCount === 0) throw new ReportedError("Result not found");
      return { deletedCount };
    });
  });

export const deleteStoredResult = async (rollNo: string) => {
  const result = await deleteStoredResultServerFn({ data: [rollNo] });
  return result;
};

export type RankJobSummary = {
  matchedCount: number | null;
  modifiedCount: number | null;
  failedCount: number;
  timeTaken: string | null;
  message: string;
};

const recalculateRanksServerFn = createServerFn({ method: "POST" }).handler(
  async () => {
    return guarded("Rank recalculation failed", async () => {
      const data = await assignRanks();
      return {
        matchedCount: data.matchedCount,
        modifiedCount: data.modifiedCount,
        failedCount: data.failed.length,
        timeTaken: data.timeTaken,
        message:
          data.matchedCount > 0
            ? "Ranks assigned successfully."
            : "No ranks to assign",
      } satisfies RankJobSummary;
    });
  }
);

export const recalculateRanks = async () => {
  const result = await recalculateRanksServerFn();
  return result;
};

const syncBranchChangesServerFn = createServerFn({ method: "POST" }).handler(
  async () => {
    return guarded("Branch sync failed", async () => {
      const data = await assignBranchChanges();
      return { timeTaken: data.timeTaken };
    });
  }
);

export const syncBranchChanges = async () => {
  const result = await syncBranchChangesServerFn();
  return result;
};

const MAX_BULK = 16;

function validRollNos(rollNos: string[], max: number) {
  const valid = Array.from(
    new Set(
      rollNos.map((r) => r.trim().toLowerCase()).filter(isValidRollNumber)
    )
  );
  if (valid.length === 0) throw new Error("No valid roll numbers to process.");
  if (valid.length > max)
    throw new Error(`Send at most ${max} roll numbers per request.`);
  return valid;
}

/** Re-scrapes semesters for a chunk; failed roll numbers come back in `errors`. */
const refreshResultsChunkServerFn = createServerFn({ method: "POST" })
  .validator((args: [string[]]) => args)
  .handler(async ({ data: [rollNos] }) => {
    return guarded("Refresh request failed", async () => {
      const valid = validRollNos(rollNos, MAX_BULK);
      const payload = await bulkRefreshResults(valid);
      return { sent: valid.length, errors: payload.errors };
    });
  });

export const refreshResultsChunk = async (rollNos: string[]) => {
  const result = await refreshResultsChunkServerFn({ data: [rollNos] });
  return result;
};

const deleteResultsBulkServerFn = createServerFn({ method: "POST" })
  .validator((args: [string[]]) => args)
  .handler(async ({ data: [rollNos] }) => {
    return guarded("Delete request failed", async () => {
      const valid = validRollNos(rollNos, 2000);
      return deleteResults(valid);
    });
  });

export const deleteResultsBulk = async (rollNos: string[]) => {
  const result = await deleteResultsBulkServerFn({ data: [rollNos] });
  return result;
};

const exportBatchResultsServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [number, "latestCgpi" | "rank.batch"])
  .handler(async ({ data: [batch, sortBy] }) => {
    return guarded("Couldn't export that batch", async () => {
      if (!Number.isInteger(batch) || batch <= 0) {
        throw new ReportedError("Invalid batch");
      }
      return batchResultsCsv(
        batch,
        sortBy === "latestCgpi" ? "latestCgpi" : "rank.batch"
      );
    });
  });

/** CSV of one batch (rollNo, name, cgpi, rank.batch), by batch rank or latest CGPI. */
export const exportBatchResults = async (
  batch: number,
  sortBy: "latestCgpi" | "rank.batch" = "rank.batch"
) => {
  const result = await exportBatchResultsServerFn({ data: [batch, sortBy] });
  return result;
};

const MAX_RECIPIENTS = 500;

const sendResultUpdateMailServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [input] }) => {
    return guarded("Couldn't send the email", async () => {
      const { valid } = parseRecipients(input);
      if (valid.length === 0)
        throw new Error("Add at least one valid email address.");
      if (valid.length > MAX_RECIPIENTS) {
        throw new Error(
          `Send to at most ${MAX_RECIPIENTS} addresses at a time.`
        );
      }
      const { accepted, rejected } = await sendEmail({
        template: "result-update",
        to: valid,
        props: {
          subject: resultMailSubject(),
          academicYear: academicYearLabel(),
          resultsUrl: new URL("/results", appConfig.url).toString(),
        },
      });
      return { accepted: accepted.length, rejected };
    });
  });

export const sendResultUpdateMail = async (input: string) => {
  const result = await sendResultUpdateMailServerFn({ data: [input] });
  return result;
};
