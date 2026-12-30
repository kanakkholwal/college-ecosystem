import { sql } from "drizzle-orm";
import { getDepartmentName } from "~/constants/core.departments";
import { db } from "~/db/connect";
import type { AbNormalResult } from "~/lib/server-apis/types";
import { invalidateResultCache } from "./admin";

// Ports apps/server's Mongo pipelines (assign-rank, abnormal-results, assign-branch-change).
// Each has a pure read for regression checks and a write built on the same SQL.

/** `db` or a transaction, so a caller can run a write and roll it back. */
export type Executor = Pick<typeof db, "execute">;

export type RankRow = {
  id: string;
  rollNo: string;
  college: number;
  batch: number;
  branch: number;
  class: number;
};

/**
 * Decision (product): rank by the CGPI of the latest term, ties share a rank (1, 2, 2, 4). Dual
 * Degree "NN-DD" entries are term 6+NN, so 07/01-DD and 08/02-DD are one term: the higher wins.
 * Class rank is per programme (batch, programme, branch); branch rank mixes programmes.
 */
const rankedRows = sql`
  with terms as (
    select r.id, (e ->> 'cgpi')::real as cgpi,
      substring(e ->> 'semester' from '^[0-9]+')::int
        + case when e ->> 'semester' like '%-DD' then 6 else 0 end as term
    from results r
    cross join lateral jsonb_array_elements(r.semesters) e
    where r.semester_count > 0
  ),
  latest as (
    select distinct on (id) id, cgpi
    from terms
    where term is not null
    order by id, term desc, cgpi desc nulls last
  ),
  scored as (
    select r.id, r.roll_no, r.batch, r.programme, r.branch,
      coalesce(latest.cgpi, r.latest_cgpi) as cgpi
    from results r
    left join latest on latest.id = r.id
    where r.semester_count > 0
  )
  select
    id,
    roll_no,
    rank() over (order by cgpi desc)::int as college,
    rank() over (partition by batch order by cgpi desc)::int as batch,
    rank() over (partition by batch, branch order by cgpi desc)::int as branch,
    rank() over (partition by batch, programme, branch order by cgpi desc)::int as class
  from scored
`;

export async function computeRanks(): Promise<RankRow[]> {
  const { rows } = await db.execute<{
    id: string;
    roll_no: string;
    college: number;
    batch: number;
    branch: number;
    class: number;
  }>(sql`${rankedRows} order by college`);
  return rows.map((r) => ({
    id: r.id,
    rollNo: r.roll_no,
    college: r.college,
    batch: r.batch,
    branch: r.branch,
    class: r.class,
  }));
}

/** One statement; records with no semesters keep their old ranks, as the Mongo bulk write left them. */
export async function assignRanks(executor: Executor = db) {
  const start = Date.now();
  const { rows } = await executor.execute<{
    matched: number;
    modified: number;
  }>(sql`
    with ranked as (${rankedRows}),
    changed as (
      update results r
      set rank_college = ranked.college,
          rank_batch = ranked.batch,
          rank_branch = ranked.branch,
          rank_class = ranked.class
      from ranked
      where r.id = ranked.id
        and (r.rank_college, r.rank_batch, r.rank_branch, r.rank_class)
          is distinct from (ranked.college, ranked.batch, ranked.branch, ranked.class)
      returning 1
    )
    select
      (select count(*) from ranked)::int as matched,
      (select count(*) from changed)::int as modified
  `);
  const counts = rows[0] ?? { matched: 0, modified: 0 };
  return {
    timeTaken: `${(Date.now() - start) / 1000}s`,
    lastUpdated: new Date().toISOString(),
    success: true,
    matchedCount: Number(counts.matched),
    modifiedCount: Number(counts.modified),
    failed: [] as unknown[],
  };
}

// Over every row (old $match was only "semesters is an array"), flag a 2+ gap from the average.
const abnormalRows = sql`
  select id, name, roll_no, programme, batch, semester_count, avg_count
  from (
    select id, name, roll_no, programme, batch, semester_count,
      avg(semester_count) over (partition by programme, batch)::float8 as avg_count
    from results
  ) t
  where abs(semester_count - avg_count) >= 2
`;

export async function findAbnormalResults(): Promise<AbNormalResult[]> {
  const { rows } = await db.execute<{
    id: string;
    name: string;
    roll_no: string;
    programme: string;
    batch: number;
    semester_count: number;
    avg_count: number;
  }>(sql`${abnormalRows} order by batch, programme, roll_no`);
  return rows.map((r) => ({
    _id: r.id,
    name: r.name,
    rollNo: r.roll_no,
    batch: r.batch,
    programme: r.programme,
    semesterCount: r.semester_count,
    avgSemesterCount: r.avg_count,
  }));
}

export async function deleteAbnormalResults(executor: Executor = db) {
  const { rows } = await executor.execute<{ id: string; roll_no: string }>(sql`
    delete from results
    where id in (select id from (${abnormalRows}) abnormal)
    returning id, roll_no
  `);
  await invalidateResultCache(
    rows.map((r) => r.roll_no),
    true
  );
  return {
    deletedCount: rows.length,
    acknowledged: true,
    abnormalIds: rows.map((r) => r.id),
  };
}

// apps/server DEPARTMENTS_LIST course_prefix to department code (getDepartmentCoursePrefix).
const COURSE_PREFIX_DEPARTMENT: Record<string, string> = {
  CS: "cse",
  EC: "ece",
  EE: "ee",
  ME: "me",
  CE: "ce",
  CH: "che",
  MS: "mse",
  MA: "mnc",
  AR: "arc",
  PH: "phy",
};

/**
 * Per record: distinct course codes from semester index 2 on, prefix = upper(code before "-"),
 * the prefix with most distinct codes wins. Mongo took the first max in undefined $setUnion
 * order; here ties go to the alphabetically first prefix (`tied` marks those records).
 */
function branchCandidates() {
  const departments = sql.join(
    Object.entries(COURSE_PREFIX_DEPARTMENT).map(
      ([prefix, code]) => sql`(${prefix}, ${getDepartmentName(code)})`
    ),
    sql`, `
  );
  return sql`
    codes as (
      select distinct r.id, c.code #>> '{}' as code
      from results r
      cross join lateral jsonb_path_query(r.semesters, '$[2 to last].courses[*].code') as c(code)
    ),
    prefixes as (
      select id, upper(split_part(code, '-', 1)) as prefix, count(*) as n
      from codes
      group by id, prefix
    ),
    top as (
      select distinct on (id) id, prefix,
        count(*) filter (where n = max_n) over (partition by id) > 1 as tied
      from (select *, max(n) over (partition by id) as max_n from prefixes) p
      order by id, n desc, prefix collate "C"
    ),
    departments(prefix, name) as (values ${departments}),
    changes as (
      select r.id, r.roll_no, r.branch as from_branch, departments.name as to_branch,
        top.prefix, top.tied
      from top
      join departments on departments.prefix = top.prefix
      join results r on r.id = top.id
      where r.branch <> departments.name
    )
  `;
}

export type BranchChange = {
  id: string;
  rollNo: string;
  from: string;
  to: string;
  prefix: string;
  tied: boolean;
};

/** Pure read: the branch moves `assignBranchChanges` would write, and how many records had a tied top prefix. */
export async function computeBranchChanges(): Promise<{
  changes: BranchChange[];
  tiedRecords: number;
}> {
  const [changes, ties] = await Promise.all([
    db.execute<{
      id: string;
      roll_no: string;
      from_branch: string;
      to_branch: string;
      prefix: string;
      tied: boolean;
    }>(sql`with ${branchCandidates()} select * from changes order by roll_no`),
    db.execute<{ tied: number }>(
      sql`with ${branchCandidates()} select count(*)::int as tied from top where tied`
    ),
  ]);
  return {
    changes: changes.rows.map((r) => ({
      id: r.id,
      rollNo: r.roll_no,
      from: r.from_branch,
      to: r.to_branch,
      prefix: r.prefix,
      tied: r.tied,
    })),
    tiedRecords: ties.rows[0]?.tied ?? 0,
  };
}

export async function assignBranchChanges(executor: Executor = db) {
  const start = Date.now();
  const { rows } = await executor.execute<{ roll_no: string }>(sql`
    with ${branchCandidates()}
    update results r
    set branch = changes.to_branch, updated_at = now()
    from changes
    where r.id = changes.id
    returning r.roll_no
  `);
  await invalidateResultCache(
    rows.map((r) => r.roll_no),
    true
  );
  return {
    timeTaken: `${(Date.now() - start) / 1000}s`,
    lastUpdated: new Date().toISOString(),
    changed: rows.length,
  };
}
