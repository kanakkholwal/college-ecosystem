import { createServerFn } from "@tanstack/react-start";
import {
  and,
  asc,
  count,
  eq,
  gt,
  ilike,
  inArray,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { z } from "zod/v3";
import { db } from "~/db/connect";
import { results } from "~/db/schema";
import { edgeGet, edgeSet } from "~/lib/cache/edge";
import { consumeRateLimit, getClientIp } from "~/lib/rate-limit";
import { redisGet, redisSet } from "~/lib/redis";
import {
  addResultFromSite,
  getStoredResult,
  invalidateResultCache,
  RESULT_LABELS_CACHE_KEY,
  resultCacheKey,
  updateResultFromSite,
} from "~/lib/results/admin";
import { assignRanks as assignResultRanks } from "~/lib/results/ranking";
import { type ResultTypeWithId, toRank } from "~/lib/results/record";

/*
/*  For Public Search
*/

type responseResultType = Omit<ResultTypeWithId, "semesters"> & {
  cgpi: number;
  prevCgpi?: number;
};
type getResultsReturnType = {
  results: responseResultType[];
  totalPages: number;
  totalCount: number;
};
const escapeLike = (str: string) => str.replace(/[\\%_]/g, "\\$&");

// Search cards never show courses, so the semesters document stays in the database.
const listColumns = {
  id: results.id,
  rollNo: results.rollNo,
  name: results.name,
  branch: results.branch,
  batch: results.batch,
  programme: results.programme,
  gender: results.gender,
  latestCgpi: results.latestCgpi,
  prevCgpi: results.prevCgpi,
  semesterCount: results.semesterCount,
  rankCollege: results.rankCollege,
  rankBatch: results.rankBatch,
  rankBranch: results.rankBranch,
  rankClass: results.rankClass,
  createdAt: results.createdAt,
  updatedAt: results.updatedAt,
};
const getResultsServerFn = createServerFn({ method: "POST", strict: false })
  .validator(
    (args: unknown) =>
      args as [
        string,
        number,
        {
          branch?: string;
          programme?: string;
          batch?: string; // comes as string from query params
          limit?: number;
          include_freshers?: boolean;
        },
        boolean | undefined,
      ]
  )
  .handler(
    async ({
      data: [query, currentPage, filter, new_cache],
    }): Promise<getResultsReturnType> => {
      try {
        const resultsPerPage = Math.max(1, filter?.limit || 32);
        const page = Math.max(1, Number(currentPage) || 1);

        // normalize batch ONCE
        let normalizedBatch: number | null = null;
        if (filter.batch && filter.batch !== "all") {
          const parsed = Number.parseInt(filter.batch.trim(), 10);
          if (!Number.isNaN(parsed)) {
            normalizedBatch = parsed;
          }
        }

        //  deterministic cache key (normalized)
        const keyParts = [
          `q=${encodeURIComponent(query || "")}`,
          `p=${page}`,
          `l=${resultsPerPage}`,
          `b=${filter?.branch ?? "all"}`,
          `pr=${filter?.programme ?? "all"}`,
          `bt=${normalizedBatch ?? "all"}`,
          `f=${filter?.include_freshers ? "1" : "0"}`,
        ];
        const cacheKey = `results:${keyParts.join("|")}`;

        // A forced refresh skips the read; the write below overwrites the stale entry.
        if (!new_cache) {
          const cached = await edgeGet<getResultsReturnType>(cacheKey);
          if (cached) return cached;
        }

        const conditions: (SQL | undefined)[] = [];

        if (query && query.trim() !== "") {
          const tokens = query.trim().split(/\s+/).filter(Boolean);
          for (const token of tokens) {
            const pattern = `%${escapeLike(token)}%`;
            conditions.push(
              or(ilike(results.name, pattern), ilike(results.rollNo, pattern))
            );
          }
        }

        if (filter.include_freshers === false) {
          conditions.push(gt(results.semesterCount, 0));
        }

        if (filter.branch && filter.branch !== "all") {
          conditions.push(eq(results.branch, filter.branch));
        }

        if (filter.programme && filter.programme !== "all") {
          conditions.push(eq(results.programme, filter.programme));
        }

        if (normalizedBatch !== null) {
          conditions.push(eq(results.batch, normalizedBatch));
        }

        const where = and(...conditions);
        const skip = (page - 1) * resultsPerPage;

        const [rows, [{ total: totalCount }]] = await Promise.all([
          db
            .select(listColumns)
            .from(results)
            .where(where)
            .orderBy(asc(results.rankCollege), sql`${results.id} collate "C"`)
            .offset(skip)
            .limit(resultsPerPage),
          db.select({ total: count() }).from(results).where(where),
        ]);

        const cards: responseResultType[] = rows.map((row) => ({
          _id: row.id,
          name: row.name,
          rollNo: row.rollNo,
          branch: row.branch,
          batch: row.batch,
          programme: row.programme,
          gender: row.gender,
          rank: toRank(row),
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          cgpi: (row.semesterCount >= 1
            ? row.latestCgpi
            : null) as unknown as number,
          prevCgpi: row.prevCgpi ?? undefined,
        }));

        const totalPages = Math.max(1, Math.ceil(totalCount / resultsPerPage));
        const response = { results: cards, totalPages, totalCount };

        // One key per search and page, so it lives in the edge cache, not KV (1k writes/day).
        await edgeSet(cacheKey, response, 60 * 60);

        return response;
      } catch (err) {
        console.error("Error in getResults:", err);
        throw new Error("Failed to fetch results");
      }
    }
  );

export const getResults = async (
  query: string,
  currentPage: number,
  filter: {
    branch?: string;
    programme?: string;
    batch?: string; // comes as string from query params
    limit?: number;
    include_freshers?: boolean;
  },
  new_cache?: boolean | undefined
) => {
  const result = await getResultsServerFn({
    data: [query, currentPage, filter, new_cache],
  });
  return result;
};

type CachedLabels = {
  branches: string[];
  batches: string[];
  programmes: string[];
};

const getCachedLabelsServerFn = createServerFn({ method: "POST" })
  .validator((newCache: boolean | undefined) => newCache)
  .handler(async ({ data: new_cache }): Promise<CachedLabels> => {
    const cacheKey = RESULT_LABELS_CACHE_KEY;
    // Read on every results page view: the edge copy spares a KV read each time.
    if (!new_cache) {
      const near = await edgeGet<CachedLabels>(cacheKey);
      if (near) return near;
      const cached = await redisGet<CachedLabels>(cacheKey);
      if (cached) {
        await edgeSet(cacheKey, cached, 300);
        return cached;
      }
    }

    try {
      const [branches, batches, programmes] = await Promise.all([
        db.selectDistinct({ value: results.branch }).from(results),
        db.selectDistinct({ value: results.batch }).from(results),
        db.selectDistinct({ value: results.programme }).from(results),
      ]);

      const labels = {
        branches: branches.map((r) => r.value),
        batches: batches.map((r) => String(r.value)),
        programmes: programmes.map((r) => r.value),
      };
      await Promise.all([
        redisSet(cacheKey, labels, 60 * 60 * 24 * 30 * 6),
        edgeSet(cacheKey, labels, 300),
      ]);
      return labels;
    } catch (err) {
      console.error("Error fetching labels:", err);
      return { branches: [], batches: [], programmes: [] };
    }
  });

export const getCachedLabels = (newCache?: boolean) =>
  getCachedLabelsServerFn({ data: newCache });

/*
/*  For admin
*/

async function loadResult(
  rollNo: string,
  update?: boolean,
  is_new?: boolean
): Promise<ResultTypeWithId | null> {
  const cacheKey = resultCacheKey(rollNo);
  if (!is_new && !update) {
    const cached = await edgeGet<ResultTypeWithId>(cacheKey);
    if (cached) return cached;
  }

  const result = await getStoredResult(rollNo);

  if (result && update) {
    const updated = await updateResultFromSite(rollNo).catch((err) => {
      console.error("Result refresh failed:", err);
      return null;
    });
    if (!updated) return null;
    await assignRanks();
    const ranked = (await getStoredResult(rollNo)) ?? updated;
    await edgeSet(cacheKey, ranked, 60);
    return ranked;
  }

  if (!result && is_new) {
    const added = await addResultFromSite(rollNo).catch((err) => {
      console.error("Result add failed:", err);
      return null;
    });
    if (!added) return null;
    await assignRanks();
    const ranked = (await getStoredResult(rollNo)) ?? added.record;
    await edgeSet(cacheKey, ranked, 60);
    return ranked;
  }

  if (!result) {
    console.log("Result not found for rollNo:", rollNo);
    return null;
  }

  await edgeSet(cacheKey, result, 60);

  return result;
}

// A refresh scrapes the college site and re-ranks every result, so it is capped per visitor and per roll number.
const REFRESH_LIMITS = {
  perIp: { max: 5, windowSeconds: 10 * 60 },
  perRollNo: { max: 3, windowSeconds: 60 * 60 },
};

export type ResultLookup = {
  result: ResultTypeWithId | null;
  refreshBlocked: boolean;
  retryAfterSeconds: number;
};

const getResultWithRefreshServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator(
    (args: unknown) => args as [string, { update?: boolean; isNew?: boolean }]
  )
  .handler(async ({ data: [rollNo, refresh] }): Promise<ResultLookup> => {
    const wantsRefresh = Boolean(refresh.update || refresh.isNew);
    if (!wantsRefresh) {
      return {
        result: await loadResult(rollNo),
        refreshBlocked: false,
        retryAfterSeconds: 0,
      };
    }

    let blocked = false;
    let retryAfterSeconds = 0;
    try {
      const ip = await getClientIp();
      const [byIp, byRoll] = await Promise.all([
        consumeRateLimit({
          key: `result-refresh:ip:${ip}`,
          ...REFRESH_LIMITS.perIp,
        }),
        consumeRateLimit({
          key: `result-refresh:roll:${rollNo.toLowerCase()}`,
          ...REFRESH_LIMITS.perRollNo,
        }),
      ]);
      blocked = !byIp.allowed || !byRoll.allowed;
      retryAfterSeconds = Math.max(
        byIp.retryAfterSeconds,
        byRoll.retryAfterSeconds
      );
    } catch (e) {
      // Fail closed: without a working limiter, serve the stored result instead of scraping.
      console.error("Rate limit check failed:", e);
      blocked = true;
    }

    const result = blocked
      ? await loadResult(rollNo)
      : await loadResult(rollNo, refresh.update, refresh.isNew);
    return { result, refreshBlocked: blocked, retryAfterSeconds };
  });

export const getResultWithRefresh = async (
  rollNo: string,
  refresh: { update?: boolean; isNew?: boolean } = {}
) => {
  const result = await getResultWithRefreshServerFn({
    data: [rollNo, refresh],
  });
  return result;
};

const getResultByRollNoServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator(
    (args: unknown) =>
      args as [string, boolean | undefined, boolean | undefined]
  )
  .handler(
    async ({
      data: [rollNo, update, is_new],
    }): Promise<ResultTypeWithId | null> => {
      const { result } = await getResultWithRefresh(rollNo, {
        update,
        isNew: is_new,
      });
      return result;
    }
  );

export const getResultByRollNo = async (
  rollNo: string,
  update?: boolean | undefined,
  is_new?: boolean | undefined
) => {
  const result = await getResultByRollNoServerFn({
    data: [rollNo, update, is_new],
  });
  return result;
};

// Not exported: exports of a "use server" file are publicly callable actions.
async function assignRanks() {
  await assignResultRanks();
  return true;
}
const freshersDataSchema = z.array(
  z.object({
    name: z.string(),
    rollNo: z.string(),
    gender: z.enum(["male", "female", "not_specified"]),
  })
);

const bulkUpdateGendersServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: unknown) => args as [z.infer<typeof freshersDataSchema>])
  .handler(async ({ data: [data] }) => {
    const parsed = freshersDataSchema.safeParse(data);
    if (!parsed.success)
      return { error: true, message: "Invalid data", data: parsed.error };

    // Only fills genders that are still unspecified, one statement per gender.
    const byGender = new Map<string, string[]>();
    for (const s of parsed.data) {
      byGender.set(s.gender, [...(byGender.get(s.gender) ?? []), s.rollNo]);
    }
    for (const [gender, rollNos] of byGender) {
      try {
        await db
          .update(results)
          .set({ gender: gender as (typeof parsed.data)[number]["gender"] })
          .where(
            and(
              inArray(results.rollNo, rollNos),
              eq(results.gender, "not_specified")
            )
          );
      } catch (e) {
        console.error("bulk gender update error:", e);
      }
    }
    await invalidateResultCache(parsed.data.map((s) => s.rollNo));

    return { error: false, message: "OK" };
  });

export const bulkUpdateGenders = async (
  data: z.infer<typeof freshersDataSchema>
) => {
  const result = await bulkUpdateGendersServerFn({ data: [data] });
  return result;
};
