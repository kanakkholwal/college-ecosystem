import { eq, inArray, sql } from "drizzle-orm";
import { getProgrammeByIdentifier } from "~/constants";
import { getDepartmentName } from "~/constants/core.departments";
import { db } from "~/db/connect";
import { type RESULT_GENDERS, results, semesterArraySchema } from "~/db/schema";
import { cacheDel } from "~/lib/cache";
import { edgeDel } from "~/lib/cache/edge";
import { serverFetch } from "~/lib/fetch-server";
import type { RawResultType } from "~/types/result";
import { type ResultTypeWithId, toResultRecord } from "./record";

type Gender = (typeof RESULT_GENDERS)[number];

export const RESULT_LABELS_CACHE_KEY = "result:cached_labels:v1";
export const resultCacheKey = (rollNo: string) => `result:r:${rollNo}`;

/** Drops cached copies after a write; a cache outage must not fail the write itself. */
export async function invalidateResultCache(
  rollNos: readonly string[],
  labels = false
) {
  // Per-roll copies live in the edge cache (local delete, 60s TTL elsewhere); labels live in KV.
  await Promise.allSettled([
    ...rollNos.map((rollNo) => edgeDel(resultCacheKey(rollNo))),
    ...(labels ? [cacheDel(RESULT_LABELS_CACHE_KEY)] : []),
  ]);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// --- Scraping (apps/server keeps the parser) ---

/**
 * A scrape that apps/server answered but couldn't complete; `status` is set for non-2xx replies and
 * `code` says why (COLLEGE_SITE_DOWN, RESULT_NOT_FOUND, INVALID_ROLL).
 */
export class ScrapeFailure extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string
  ) {
    super(message);
    this.name = "ScrapeFailure";
  }
}

type ScrapeReply = {
  message?: string;
  data: RawResultType | null;
  error?: string | null;
  code?: string;
};

export async function scrapeFromSite(rollNo: string): Promise<RawResultType> {
  const { data, error } = await serverFetch<ScrapeReply>(
    "/api/results/:rollNo/scrape",
    { method: "POST", params: { rollNo } }
  );
  if (error) {
    const { code } = error as { code?: unknown };
    throw new ScrapeFailure(
      (typeof error.message === "string" && error.message) ||
        "Failed to fetch result",
      error.status,
      typeof code === "string" ? code : undefined
    );
  }
  if (!data?.data || data.error) {
    throw new ScrapeFailure(
      data?.error || data?.message || "Scraping failed",
      undefined,
      data?.code
    );
  }
  return data.data;
}

function scrapedValues(raw: RawResultType) {
  return {
    rollNo: raw.rollNo,
    name: raw.name,
    branch: raw.branch,
    batch: raw.batch,
    programme: raw.programme,
    semesters: semesterArraySchema.parse(raw.semesters),
  };
}

/** Saves a scrape: new rows get every field, existing rows only fresh semesters. */
async function saveScrapedSemesters(raw: RawResultType) {
  const values = scrapedValues(raw);
  await db
    .insert(results)
    .values({ ...values, gender: raw.gender ?? "not_specified" })
    .onConflictDoUpdate({
      target: results.rollNo,
      set: { semesters: values.semesters, updatedAt: new Date() },
    });
}

export async function scrapeAndSaveResult(
  rollNo: string
): Promise<{ rollNo: string; success: boolean; error: string | null }> {
  try {
    const raw = await scrapeFromSite(rollNo);
    // Spaces out requests to the college site.
    await sleep(500);
    await saveScrapedSemesters(raw);
    return { rollNo, success: true, error: null };
  } catch (e) {
    return {
      rollNo,
      success: false,
      error: e instanceof Error ? e.message : "Unknown error",
    };
  }
}

const BULK_CONCURRENCY = 8;

export async function bulkRefreshResults(rollNos: readonly string[]) {
  const summary = {
    total: rollNos.length,
    updated: 0,
    errors: [] as { rollNo: string; error: string }[],
  };
  for (let i = 0; i < rollNos.length; i += BULK_CONCURRENCY) {
    const outcomes = await Promise.all(
      rollNos.slice(i, i + BULK_CONCURRENCY).map(scrapeAndSaveResult)
    );
    for (const outcome of outcomes) {
      if (outcome.success) summary.updated += 1;
      else
        summary.errors.push({
          rollNo: outcome.rollNo,
          error: outcome.error || "Scraping failed",
        });
    }
  }
  await invalidateResultCache(rollNos);
  return summary;
}

// --- CRUD by roll number ---

export async function getStoredResult(
  rollNo: string
): Promise<ResultTypeWithId | null> {
  const [row] = await db
    .select()
    .from(results)
    .where(eq(results.rollNo, rollNo))
    .limit(1);
  return row ? toResultRecord(row) : null;
}

/** Scrapes and inserts a missing record; an existing one is returned untouched. */
export async function addResultFromSite(
  rollNo: string
): Promise<{ record: ResultTypeWithId; created: boolean }> {
  const existing = await getStoredResult(rollNo);
  if (existing) return { record: existing, created: false };

  const raw = await scrapeFromSite(rollNo);
  const [row] = await db
    .insert(results)
    .values({ ...scrapedValues(raw), rollNo })
    .returning();
  await invalidateResultCache([rollNo], true);
  return { record: toResultRecord(row), created: true };
}

/** Re-scrapes every scraped field of a stored record; null when it isn't stored. */
export async function updateResultFromSite(
  rollNo: string,
  attributes: { gender?: Gender } = {}
): Promise<ResultTypeWithId | null> {
  const [existing] = await db
    .select({ id: results.id })
    .from(results)
    .where(eq(results.rollNo, rollNo))
    .limit(1);
  if (!existing) return null;

  const { rollNo: _, ...values } = scrapedValues(await scrapeFromSite(rollNo));
  const [row] = await db
    .update(results)
    .set({
      ...values,
      ...(attributes.gender ? { gender: attributes.gender } : {}),
    })
    .where(eq(results.id, existing.id))
    .returning();
  await invalidateResultCache([rollNo], true);
  return row ? toResultRecord(row) : null;
}

export async function deleteResults(rollNos: readonly string[]) {
  if (rollNos.length === 0) return { deletedCount: 0 };
  const deleted = await db
    .delete(results)
    .where(inArray(results.rollNo, [...rollNos]))
    .returning({ rollNo: results.rollNo });
  await invalidateResultCache(rollNos, true);
  return { deletedCount: deleted.length };
}

// --- Freshers ---

// Names come from DEPARTMENTS_LIST so stored branches match branch-change detection and ranking.
function determineDepartment(rollNo: string) {
  const roll = rollNo.toLowerCase();
  const has = (key: string) => roll.includes(key);
  if (has("bar")) return getDepartmentName("arc");
  if (has("bce")) return getDepartmentName("ce");
  if (has("bme")) return getDepartmentName("me");
  if (has("bms")) return getDepartmentName("mse");
  if (has("bma")) return getDepartmentName("mnc");
  if (has("bph")) return getDepartmentName("phy");
  if (has("bee")) return getDepartmentName("ee");
  if (has("bec") || has("dec")) return getDepartmentName("ece");
  if (has("bcs") || has("dcs")) return getDepartmentName("cse");
  if (has("bch")) return getDepartmentName("che");
  throw new Error("No Similar branch");
}

/** Batch, branch and programme from the roll number alone. Throws if it can't be resolved. */
export function studentInfoFromRollNo(rollNo: string) {
  const batchCode = Number.parseInt(rollNo.substring(0, 2), 10);
  if (Number.isNaN(batchCode) || batchCode < 20) {
    throw new Error("Invalid Roll No");
  }
  return {
    batch: 2000 + batchCode,
    branch: determineDepartment(rollNo),
    programme: getProgrammeByIdentifier(
      rollNo.toLowerCase().substring(2, 5),
      false
    ).name,
  };
}

/** A fresher import that resolved no batch or branch for some rows; nothing was written. */
export class UnresolvedFreshersError extends Error {
  constructor(readonly rows: { rollNo: string; error: string }[]) {
    super(
      `Couldn't determine batch or branch for ${rows.length} roll number(s)`
    );
    this.name = "UnresolvedFreshersError";
  }
}

export async function importFreshers(
  students: readonly { name: string; rollNo: string; gender: Gender }[]
) {
  const start = Date.now();
  const unresolved: { rollNo: string; error: string }[] = [];
  const rows = students.flatMap((student) => {
    try {
      return [
        {
          ...studentInfoFromRollNo(student.rollNo),
          name: student.name,
          rollNo: student.rollNo,
          gender: student.gender,
          semesters: [],
        },
      ];
    } catch (err) {
      unresolved.push({
        rollNo: student.rollNo,
        error: err instanceof Error ? err.message : String(err),
      });
      return [];
    }
  });
  // Nothing is inserted unless every row resolves, so no fresher is saved with a placeholder batch.
  if (unresolved.length > 0) throw new UnresolvedFreshersError(unresolved);

  const inserted =
    rows.length === 0
      ? []
      : await db
          .insert(results)
          .values(rows)
          .onConflictDoNothing({ target: results.rollNo })
          .returning({ rollNo: results.rollNo });
  await invalidateResultCache(
    inserted.map((r) => r.rollNo),
    true
  );
  return {
    timeTaken: `${(Date.now() - start) / 1000}s`,
    lastUpdated: new Date().toISOString(),
    results: `${inserted.length} freshers imported`,
    imported: inserted.length,
  };
}

// --- Export ---

export async function batchResultsCsv(
  batch: number,
  sortBy: "latestCgpi" | "rank.batch" = "rank.batch"
) {
  const rows = await db
    .select({
      rollNo: results.rollNo,
      name: results.name,
      cgpi: results.latestCgpi,
      rankBatch: results.rankBatch,
    })
    .from(results)
    .where(eq(results.batch, batch))
    .orderBy(
      ...(sortBy === "latestCgpi"
        ? [sql`${results.latestCgpi} desc`, results.rollNo]
        : [results.rankBatch, results.rollNo])
    );
  const csvCell = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.map((r) =>
    [r.rollNo, r.name, r.cgpi, r.rankBatch].map(csvCell).join(",")
  );
  return {
    filename: `results-batch-${batch}.csv`,
    csv: ["rollNo,name,cgpi,rank.batch", ...lines].join("\n"),
  };
}
