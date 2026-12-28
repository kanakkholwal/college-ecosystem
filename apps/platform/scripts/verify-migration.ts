// Compares MongoDB with the Postgres copy. Usage: npx tsx scripts/verify-migration.ts --env .env.branch
// Exits 1 on any mismatch, so it can gate a cutover.
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { type Document, MongoClient, type ObjectId } from "mongodb";
import { semesterArraySchema } from "../src/db/schema";

const args = process.argv.slice(2);
const envFile = args[args.indexOf("--env") + 1] ?? ".env.branch";
const read = (file: string) =>
  Object.fromEntries(
    readFileSync(file, "utf8")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => {
        const i = l.indexOf("=");
        return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, "")];
      })
  );
const sql = neon(read(envFile).DATABASE_URL);
const mongo = new MongoClient(read(".env.production").MONGODB_URI);
await mongo.connect();
const m = mongo.db("production");
const hex = (id: unknown) => (id as ObjectId).toHexString();
const problems: string[] = [];

// Counts: collection -> table (and an optional Mongo filter for rows the copy dropped on purpose).
const pairs: [string, string][] = [
  ["results", "results"],
  ["faculties", "faculties"],
  ["headerschemas", "scrape_header_schemes"],
  ["resultscrapinglogs", "scrape_tasks"],
  ["hostels", "hostels"],
  ["hostelstudents", "hostel_students"],
  ["hostelrooms", "hostel_rooms"],
  ["roommembers", "room_members"],
  ["allotmentslots", "allotment_slots"],
  ["outpasses", "outpasses"],
  ["communityposts", "community_posts"],
  ["polls", "polls"],
  ["announcements", "announcements"],
  ["events", "events"],
  ["timetables", "timetables"],
];
const counts = [];
for (const [col, table] of pairs) {
  const mongoCount = await m.collection(col).countDocuments();
  const [{ n }] = await sql.query(`select count(*)::int as n from "${table}"`);
  counts.push({ collection: col, mongo: mongoCount, postgres: n, ok: mongoCount === n });
  if (mongoCount !== n) problems.push(`${col}: mongo ${mongoCount} vs postgres ${n}`);
}
console.table(counts);

// Results: every row, deep.
const pg = new Map(
  (await sql`select id, roll_no, name, branch, batch, programme, gender, semesters, latest_cgpi, semester_count,
                    rank_college, rank_batch, rank_branch, rank_class from results`).map((r) => [r.id as string, r])
);
let checked = 0;
const strip = (sems: Document[]) =>
  semesterArraySchema.parse(sems.map((sem) => ({ ...sem, semester: String(sem.semester) })));
for await (const d of m.collection("results").find({})) {
  const row = pg.get(hex(d._id));
  if (!row) {
    problems.push(`result ${d.rollNo}: missing in postgres`);
    continue;
  }
  checked++;
  const parsed = semesterArraySchema.safeParse(row.semesters);
  if (!parsed.success) problems.push(`result ${d.rollNo}: postgres semesters fail the schema`);
  if (JSON.stringify(parsed.success ? parsed.data : null) !== JSON.stringify(strip(d.semesters ?? [])))
    problems.push(`result ${d.rollNo}: semesters differ`);
  for (const [mk, pk] of [["rollNo", "roll_no"], ["name", "name"], ["branch", "branch"], ["programme", "programme"]] as const)
    if (d[mk] !== row[pk]) problems.push(`result ${d.rollNo}: ${mk} differs`);
  if (Number(d.batch) !== row.batch) problems.push(`result ${d.rollNo}: batch differs`);
  for (const k of ["college", "batch", "branch", "class"] as const)
    if ((d.rank?.[k] ?? 0) !== row[`rank_${k}`]) problems.push(`result ${d.rollNo}: rank.${k} differs`);
  const lastCgpi = d.semesters?.at(-1)?.cgpi ?? 0;
  if (Math.abs(lastCgpi - row.latest_cgpi) > 1e-4) problems.push(`result ${d.rollNo}: latest_cgpi ${row.latest_cgpi} vs ${lastCgpi}`);
  if ((d.semesters?.length ?? 0) !== row.semester_count) problems.push(`result ${d.rollNo}: semester_count differs`);
}

// Hostels: staff and warden carried over.
for (const h of await m.collection("hostels").find({}).toArray()) {
  const [row] = await sql`select warden_email, (select count(*)::int from hostel_staff where hostel_id = ${hex(h._id)}) staff
                          from hostels where id = ${hex(h._id)}`;
  if (!row) problems.push(`hostel ${h.slug}: missing`);
  else {
    if (row.warden_email !== (h.warden?.email ?? "")) problems.push(`hostel ${h.slug}: warden email differs`);
    if (row.staff !== (h.administrators?.length ?? 0)) problems.push(`hostel ${h.slug}: staff ${row.staff} vs ${h.administrators?.length ?? 0}`);
  }
}

// Outpasses: status and owner.
for (const o of await m.collection("outpasses").find({}).toArray()) {
  const [row] = await sql`select status, student_id from outpasses where id = ${hex(o._id)}`;
  if (!row || row.status !== o.status || row.student_id !== hex(o.student)) problems.push(`outpass ${hex(o._id)}: differs`);
}

const [{ size }] = await sql`select pg_size_pretty(pg_database_size(current_database())) as size`;
console.log(`results deep-checked: ${checked}; database size now ${size}`);
await mongo.close();
if (problems.length) {
  console.log(`${problems.length} problem(s):`);
  for (const p of problems.slice(0, 40)) console.log(` - ${p}`);
  process.exit(1);
}
console.log("verify: OK");
