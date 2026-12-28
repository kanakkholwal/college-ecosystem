// Captures the OLD MongoDB behaviour as fixtures for the results regression suite. Read-only.
// Usage (from apps/platform): npx tsx scripts/regression/capture-mongo.ts
// Pipelines are copied verbatim from the pre-migration code (git show <rev>:apps/server/src/constants/pipelines.ts).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { type Document, MongoClient } from "mongodb";

const uri = readFileSync(".env.production", "utf8")
  .split(/\r?\n/)
  .find((l) => l.startsWith("MONGODB_URI="))
  ?.slice(12)
  .replace(/^["']|["']$/g, "");
if (!uri) throw new Error("MONGODB_URI missing in .env.production");

const assignRank: Document[] = [
  { $match: { semesters: { $exists: true, $ne: [], $type: "array" }, latestCgpi: { $gte: 0 } } },
  { $sort: { latestCgpi: -1, _id: 1 } },
  { $project: { _id: 1, batch: 1, branch: 1, rank: 1 } },
  { $group: { _id: null, results: { $push: "$$ROOT" } } },
  { $unwind: { path: "$results", includeArrayIndex: "collegeRank" } },
  { $set: { "results.rank.college": { $add: ["$collegeRank", 1] } } },
  { $group: { _id: "$results.batch", results: { $push: "$results" } } },
  { $unwind: { path: "$results", includeArrayIndex: "batchRank" } },
  { $set: { "results.rank.batch": { $add: ["$batchRank", 1] } } },
  { $group: { _id: { batch: "$results.batch", branch: "$results.branch" }, results: { $push: "$results" } } },
  { $unwind: { path: "$results", includeArrayIndex: "branchRank" } },
  { $set: { "results.rank.branch": { $add: ["$branchRank", 1] } } },
  { $group: { _id: { batch: "$results.batch", branch: "$results.branch" }, results: { $push: "$results" } } },
  { $unwind: { path: "$results", includeArrayIndex: "classRank" } },
  { $set: { "results.rank.class": { $add: ["$classRank", 1] } } },
  { $replaceRoot: { newRoot: "$results" } },
  { $project: { _id: 1, rank: 1 } },
];

const abnormalResults: Document[] = [
  { $match: { semesters: { $type: "array" } } },
  { $addFields: { semesterCount: { $size: "$semesters" } } },
  { $group: { _id: { programme: "$programme", batch: "$batch" }, avgSemesterCount: { $avg: "$semesterCount" }, docs: { $push: "$$ROOT" } } },
  { $unwind: "$docs" },
  { $replaceRoot: { newRoot: { $mergeObjects: ["$docs", { avgSemesterCount: "$avgSemesterCount" }] } } },
  { $addFields: { diff: { $abs: { $subtract: ["$semesterCount", "$avgSemesterCount"] } } } },
  { $match: { diff: { $gte: 2 } } },
  { $project: { name: 1, rollNo: 1, programme: 1, batch: 1, semesterCount: 1, avgSemesterCount: 1 } },
];

const assignBranchChange: Document[] = [
  {
    $project: {
      _id: 1,
      rollNo: 1,
      branch: 1,
      semesters: {
        $slice: [{ $ifNull: ["$semesters", []] }, 2, { $max: [{ $size: { $ifNull: ["$semesters", []] } }, 1] }],
      },
    },
  },
  { $addFields: { courseCodes: { $reduce: { input: "$semesters", initialValue: [], in: { $concatArrays: ["$$value", "$$this.courses.code"] } } } } },
  {
    $addFields: {
      uniquePrefixes: {
        $map: { input: { $setUnion: "$courseCodes" }, as: "code", in: { $toUpper: { $arrayElemAt: [{ $split: ["$$code", "-"] }, 0] } } },
      },
    },
  },
  { $unset: ["semesters", "courseCodes"] },
];

/** The old public search pipeline (common.result.ts) for one filter, first page. */
function searchPipeline(match: Document, limit: number): Document[] {
  return [
    { $match: match },
    { $sort: { "rank.college": 1 } },
    { $limit: limit },
    { $project: { _id: 1, rollNo: 1, "rank.college": 1 } },
  ];
}
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tokenMatch = (q: string) => ({
  $and: q.trim().split(/\s+/).map((t) => ({ $or: [{ name: { $regex: escape(t), $options: "i" } }, { rollNo: { $regex: escape(t), $options: "i" } }] })),
});

const client = new MongoClient(uri, { readPreference: "secondaryPreferred" });
await client.connect();
const results = client.db("production").collection("results");

const ranks = await results.aggregate(assignRank, { allowDiskUse: true }).toArray();
// Same algorithm on corrected input: latestCgpi taken from the last semester, as the pre-save hook meant it
// to be (1,627 docs lack the field and 1 is stale). This is the oracle for SQL equivalence.
const correctedRanks = await results
  .aggregate([{ $set: { latestCgpi: { $ifNull: [{ $last: "$semesters.cgpi" }, null] } } }, ...assignRank], { allowDiskUse: true })
  .toArray();
const abnormal = await results.aggregate(abnormalResults, { allowDiskUse: true }).toArray();
const branch = await results.aggregate(assignBranchChange, { allowDiskUse: true }).toArray();
const stored = await results.find({}, { projection: { rank: 1, latestCgpi: 1, rollNo: 1, semesters: { $slice: -1 } } }).toArray();

// Search cases: a sample of real names/rolls plus filters the UI offers.
const sample = await results.aggregate([{ $sample: { size: 12 } }, { $project: { name: 1, rollNo: 1, batch: 1, branch: 1, programme: 1 } }]).toArray();
const cases: { label: string; match: Document; query?: string; filter?: Document }[] = [
  { label: "all", match: {} },
  { label: "no freshers", match: { "semesters.0": { $exists: true } }, filter: { include_freshers: false } },
];
for (const s of sample) {
  const first = String(s.name).split(/\s+/)[0];
  cases.push({ label: `name:${first}`, match: tokenMatch(first), query: first });
  cases.push({ label: `roll:${String(s.rollNo).slice(0, 5)}`, match: tokenMatch(String(s.rollNo).slice(0, 5)), query: String(s.rollNo).slice(0, 5) });
  cases.push({ label: `batch+branch:${s.batch}/${s.branch}`, match: { batch: s.batch, branch: s.branch }, filter: { batch: s.batch, branch: s.branch } });
}
const search = [];
for (const c of cases) {
  const rows = await results.aggregate(searchPipeline(c.match, 50)).toArray();
  const total = await results.countDocuments(c.match);
  search.push({ ...c, total, rows: rows.map((r) => ({ id: r._id.toHexString(), rank: r.rank?.college ?? 0 })) });
}
await client.close();

mkdirSync(".local/regression", { recursive: true });
const hexed = <T extends Document>(rows: T[]) => rows.map((r) => ({ ...r, _id: r._id.toHexString() }));
writeFileSync(".local/regression/ranks.json", JSON.stringify(hexed(ranks)));
writeFileSync(".local/regression/ranks-corrected.json", JSON.stringify(hexed(correctedRanks)));
writeFileSync(".local/regression/abnormal.json", JSON.stringify(hexed(abnormal)));
writeFileSync(".local/regression/branch-change.json", JSON.stringify(hexed(branch)));
writeFileSync(
  ".local/regression/stored.json",
  JSON.stringify(stored.map((d) => ({ id: d._id.toHexString(), rollNo: d.rollNo, rank: d.rank, latestCgpi: d.latestCgpi, lastSemCgpi: d.semesters?.[0]?.cgpi ?? null })))
);
writeFileSync(".local/regression/search.json", JSON.stringify(search));

const staleLatest = stored.filter((d) => d.semesters?.length && Math.abs((d.latestCgpi ?? 0) - (d.semesters[0]?.cgpi ?? 0)) > 1e-6);
const staleRanks = stored.filter((d) => {
  const n = ranks.find((r) => r._id.equals(d._id));
  return n && JSON.stringify(n.rank) !== JSON.stringify({ college: d.rank?.college, batch: d.rank?.batch, branch: d.rank?.branch, class: d.rank?.class });
});
console.log({
  ranked: ranks.length,
  rankedCorrected: correctedRanks.length,
  abnormal: abnormal.length,
  branchRows: branch.length,
  searchCases: search.length,
  storedLatestCgpiDiffersFromLastSemester: staleLatest.length,
  storedRanksDifferFromFreshPipeline: staleRanks.length,
});
