// Results regression suite: new Postgres code vs fixtures captured from the old MongoDB pipelines.
// Usage (from apps/platform): DATABASE_URL=<branch url> npx tsx scripts/regression/compare-postgres.ts
// Read-only: only the pure compute functions run. Exits 1 on any unexplained difference.
import { readFileSync, writeFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import {
  computeBranchChanges,
  computeRanks,
  findAbnormalResults,
} from "../../src/lib/results/ranking";

const fx = (name: string) => JSON.parse(readFileSync(`.local/regression/${name}.json`, "utf8"));
const failures: string[] = [];
const section = (title: string) => console.log(`\n## ${title}`);

// --- Ranks: algorithm equivalence against the old pipeline on corrected input ---
section("Ranks vs old pipeline (corrected input)");
const oracle = new Map<string, { college: number; batch: number; branch: number; class: number }>(
  fx("ranks-corrected").map((r: { _id: string; rank: never }) => [r._id, r.rank])
);
const fresh = await computeRanks();
const mismatches: string[] = [];
for (const r of fresh) {
  const o = oracle.get(r.id);
  if (!o) {
    mismatches.push(`${r.rollNo}: ranked by SQL, not by the old pipeline`);
    continue;
  }
  for (const k of ["college", "batch", "branch", "class"] as const)
    if (o[k] !== r[k]) mismatches.push(`${r.rollNo}: ${k} ${r[k]} vs old ${o[k]}`);
  oracle.delete(r.id);
}
for (const id of oracle.keys()) mismatches.push(`${id}: ranked by the old pipeline, not by SQL`);
console.log(`students ranked: ${fresh.length}; mismatches: ${mismatches.length}`);
if (mismatches.length) failures.push(...mismatches.slice(0, 20).map((m) => `rank ${m}`));

// --- Ranks: impact on what students see today ---
section("Rank impact vs ranks stored today");
const stored = new Map<string, { rollNo: string; rank: Record<string, number> }>(
  fx("stored").map((d: { id: string }) => [d.id, d])
);
const changed = { college: 0, batch: 0, branch: 0, newlyRanked: 0 };
const impact: string[] = ["rollNo,field,before,after"];
for (const r of fresh) {
  const before = stored.get(r.id)?.rank ?? {};
  if (!before.college) changed.newlyRanked++;
  for (const k of ["college", "batch", "branch"] as const)
    if ((before[k] ?? 0) !== r[k]) {
      changed[k]++;
      impact.push(`${r.rollNo},${k},${before[k] ?? 0},${r[k]}`);
    }
}
writeFileSync(".local/regression/rank-impact.csv", impact.join("\n"));
console.log({ ...changed, report: ".local/regression/rank-impact.csv" });

// --- Abnormal results ---
section("Abnormal results");
const oldAbnormal: { rollNo: string; semesterCount: number; avgSemesterCount: number }[] = fx("abnormal");
const newAbnormal = await findAbnormalResults();
const key = (a: { rollNo: string }) => a.rollNo;
const oldSet = new Map(oldAbnormal.map((a) => [key(a), a]));
const newSet = new Map(newAbnormal.map((a) => [key(a as { rollNo: string }), a as unknown as (typeof oldAbnormal)[number]]));
let abnormalDiffs = 0;
for (const [roll, o] of oldSet) {
  const n = newSet.get(roll);
  if (!n) failures.push(`abnormal ${roll}: missing in SQL`), abnormalDiffs++;
  else if (n.semesterCount !== o.semesterCount || Math.abs(n.avgSemesterCount - o.avgSemesterCount) > 1e-6)
    failures.push(`abnormal ${roll}: values differ`), abnormalDiffs++;
}
for (const roll of newSet.keys()) if (!oldSet.has(roll)) failures.push(`abnormal ${roll}: extra in SQL`), abnormalDiffs++;
console.log(`old ${oldSet.size}, new ${newSet.size}, differences ${abnormalDiffs}`);

// --- Branch change: re-derive the old decisions from the captured prefixes ---
section("Branch change");
// The old mapping, from apps/server, is the oracle for the hard-coded table in ranking.ts.
const { getDepartmentCoursePrefix } = await import("../../../server/src/constants/departments");
const oldDecisions = new Map<string, { to: string | null; tied: boolean }>();
for (const r of fx("branch-change") as { rollNo: string; branch: string; uniquePrefixes?: string[] }[]) {
  const counts: Record<string, number> = {};
  for (const p of r.uniquePrefixes ?? []) counts[p] = (counts[p] ?? 0) + 1;
  const max = Math.max(0, ...Object.values(counts));
  const top = Object.keys(counts).filter((p) => counts[p] === max);
  const dept = getDepartmentCoursePrefix(top.sort()[0] ?? "");
  const to = dept && dept !== "other" && dept !== r.branch ? dept : null;
  oldDecisions.set(r.rollNo, { to, tied: top.length > 1 });
}
const { changes } = await computeBranchChanges();
const newDecisions = new Map(changes.map((c) => [c.rollNo, c.to]));
let branchDiffs = 0;
let tiedOnly = 0;
for (const [roll, o] of oldDecisions) {
  const n = newDecisions.get(roll) ?? null;
  if (n === o.to) continue;
  if (o.tied) tiedOnly++;
  else failures.push(`branch ${roll}: SQL ${n} vs old ${o.to}`), branchDiffs++;
}
console.log(`old changes ${[...oldDecisions.values()].filter((d) => d.to).length}, new ${changes.length}, differences ${branchDiffs}, tie-only differences ${tiedOnly}`);

// --- Search: page-1 order and totals ---
section("Search");
const sql = neon(process.env.DATABASE_URL as string);
let searchDiffs = 0;
for (const c of fx("search") as { label: string; total: number; query?: string; filter?: Record<string, unknown>; rows: { id: string; rank: number }[] }[]) {
  const where: string[] = [];
  const params: unknown[] = [];
  for (const t of (c.query ?? "").trim().split(/\s+/).filter(Boolean)) {
    params.push(`%${t.replace(/[\\%_]/g, "\\$&")}%`);
    where.push(`(name ilike $${params.length} or roll_no ilike $${params.length})`);
  }
  if (c.filter?.include_freshers === false) where.push("semester_count > 0");
  if (c.filter?.batch !== undefined) (params.push(c.filter.batch), where.push(`batch = $${params.length}`));
  if (c.filter?.branch !== undefined) (params.push(c.filter.branch), where.push(`branch = $${params.length}`));
  const clause = where.length ? `where ${where.join(" and ")}` : "";
  // Old ranks from the capture: search order is checked against the ranks Mongo held at capture time.
  const ids = new Set(c.rows.map((r) => r.id));
  const [{ n }] = await sql.query(`select count(*)::int n from results ${clause}`, params);
  if (n !== c.total) failures.push(`search ${c.label}: total ${n} vs old ${c.total}`), searchDiffs++;
  const got = await sql.query(`select id, rank_college from results ${clause} order by rank_college, id collate "C" limit 50`, params);
  // Ties on rank_college come back in Mongo's unspecified order, so compare each rank group as a set.
  const groups = (rows: { id: string; rank: number }[]) => {
    const m = new Map<number, Set<string>>();
    for (const r of rows) m.set(r.rank, (m.get(r.rank) ?? new Set()).add(r.id));
    return m;
  };
  const a = groups(c.rows);
  const b = groups(got.map((r) => ({ id: r.id as string, rank: r.rank_college as number })));
  const last = Math.max(...a.keys(), -1);
  for (const [rank, set] of a) {
    if (rank === last && c.rows.length === 50) continue; // the page edge can split a tie group
    const other = b.get(rank);
    if (!other || other.size !== set.size || [...set].some((id) => !other.has(id))) {
      failures.push(`search ${c.label}: rank group ${rank} differs`);
      searchDiffs++;
      break;
    }
  }
  void ids;
}
console.log(`cases ${fx("search").length}, differences ${searchDiffs}`);

section("Verdict");
if (failures.length) {
  console.log(`${failures.length} difference(s):`);
  for (const f of failures.slice(0, 40)) console.log(` - ${f}`);
  process.exit(1);
}
console.log("regression: OK");
