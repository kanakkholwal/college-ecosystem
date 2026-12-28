// Copies MongoDB collections into the Postgres tables that replace them.
// Usage (from apps/platform): npx tsx scripts/mongo-to-pg.ts --env .env.branch [--only results,events] [--dry-run]
// Idempotent: every row upserts on its id, so a re-run after a fix only rewrites what changed.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { sql as dsql, getTableColumns } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import type { PgTable } from "drizzle-orm/pg-core";
import { type Document, MongoClient, type ObjectId } from "mongodb";
import * as s from "../src/db/schema";
import { newId } from "../src/db/ids";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : (args[i + 1] ?? "");
};
const envFile = flag("env") ?? ".env.branch";
const only = flag("only")?.split(",").filter(Boolean);
const dryRun = args.includes("--dry-run");

const env = Object.fromEntries(
  readFileSync(envFile, "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, "")];
    })
);
// Mongo is always read from production: the branch is a copy of the production Postgres.
const mongoEnv = Object.fromEntries(
  readFileSync(".env.production", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.startsWith("MONGODB_URI="))
    .map((l) => ["MONGODB_URI", l.slice(12).replace(/^["']|["']$/g, "")])
);

const db = drizzle(neon(env.DATABASE_URL), { casing: "snake_case" });
const hex = (id: unknown) =>
  id == null ? null : typeof id === "string" ? id : (id as ObjectId).toHexString();
const date = (v: unknown) => (v ? new Date(v as string) : null);
const report: Record<string, { read: number; written: number; skipped: string[] }> = {};

/** Upsert in chunks; on conflict every non-key column is refreshed. */
async function upsert(name: string, table: PgTable, rows: Record<string, unknown>[], key: string[]) {
  report[name] ??= { read: rows.length, written: 0, skipped: [] };
  if (dryRun || rows.length === 0) return;
  const cols = getTableColumns(table);
  const keyCols = key.map((k) => cols[k]);
  const updatable = Object.entries(cols).filter(
    ([k, c]) => !key.includes(k) && !(c as { generated?: unknown }).generated
  );
  for (let i = 0; i < rows.length; i += 300) {
    const chunk = rows.slice(i, i + 300);
    await db
      .insert(table)
      .values(chunk as never)
      .onConflictDoUpdate({
        target: keyCols as never,
        set: Object.fromEntries(
          updatable.map(([k, c]) => [k, dsql.raw(`excluded."${(c as { name: string }).name}"`)])
        ),
      });
    report[name].written += chunk.length;
  }
}

const skip = (name: string, why: string) => {
  report[name] ??= { read: 0, written: 0, skipped: [] };
  report[name].skipped.push(why);
};

const run = (name: string) => !only || only.includes(name);

const mongo = new MongoClient(mongoEnv.MONGODB_URI);
await mongo.connect();
const m = mongo.db("production");
const all = (name: string) => m.collection(name).find({}).toArray();

// --- Results ---
if (run("results")) {
  const rows = [];
  for (const d of await all("results")) {
    const semesters = s.semesterArraySchema.safeParse(
      (d.semesters ?? []).map((sem: Document) => ({ ...sem, semester: String(sem.semester) }))
    );
    if (!semesters.success) {
      skip("results", `${d.rollNo}: ${semesters.error.issues[0]?.path.join(".")} ${semesters.error.issues[0]?.message}`);
      continue;
    }
    rows.push({
      id: hex(d._id),
      rollNo: d.rollNo,
      name: d.name,
      branch: d.branch,
      batch: Number(d.batch),
      programme: d.programme,
      gender: s.RESULT_GENDERS.includes(d.gender) ? d.gender : "not_specified",
      semesters: semesters.data,
      rankCollege: d.rank?.college ?? 0,
      rankBatch: d.rank?.batch ?? 0,
      rankBranch: d.rank?.branch ?? 0,
      rankClass: d.rank?.class ?? 0,
      createdAt: date(d.createdAt) ?? new Date(),
      updatedAt: date(d.updatedAt) ?? new Date(),
    });
  }
  await upsert("results", s.results, rows, ["id"]);
}

// --- Scraping ---
if (run("faculties")) {
  await upsert(
    "faculties",
    s.faculties,
    (await all("faculties")).map((d) => ({ id: hex(d._id), name: d.name, email: d.email, department: d.department })),
    ["id"]
  );
}
if (run("headerschemas")) {
  await upsert(
    "headerschemas",
    s.scrapeHeaderSchemes,
    (await all("headerschemas")).map((d) => ({
      id: hex(d._id),
      scheme: d.scheme,
      url: d.url,
      referer: d.Referer,
      csrfToken: d.CSRFToken,
      requestVerificationToken: d.RequestVerificationToken,
      available: d.available ?? true,
    })),
    ["id"]
  );
}
if (run("resultscrapinglogs")) {
  const tasks = [];
  const items: Record<string, unknown>[] = [];
  for (const d of await all("resultscrapinglogs")) {
    tasks.push({
      id: hex(d._id),
      taskId: d.taskId,
      listType: d.list_type,
      status: d.status,
      processable: d.processable ?? 0,
      processed: d.processed ?? 0,
      success: d.success ?? 0,
      failed: d.failed ?? 0,
      startTime: date(d.startTime) ?? new Date(),
      endTime: date(d.endTime),
      lockedBy: null,
      lockExpiresAt: null,
      lastHeartbeat: date(d.lastHeartbeat),
    });
    const reasons = new Map<string, string>((d.data ?? []).map((x: Document) => [x.roll_no, x.reason]));
    const seen = new Set<string>();
    let position = 0;
    const add = (rollNo: string, state: "queued" | "success" | "failed") => {
      if (seen.has(rollNo)) return;
      seen.add(rollNo);
      items.push({ taskId: d.taskId, rollNo, state, position: position++, reason: reasons.get(rollNo) ?? null });
    };
    for (const r of d.successfulRollNos ?? []) add(r, "success");
    for (const r of d.failedRollNos ?? []) add(r, "failed");
    for (const r of d.queue ?? []) add(r, "queued");
  }
  await upsert("resultscrapinglogs", s.scrapeTasks, tasks, ["id"]);
  await upsert("resultscrapinglogs.items", s.scrapeTaskItems, items, ["taskId", "rollNo"]);
}

// --- Hostels (foreign-key order) ---
const hostelIds = new Set<string>();
if (run("hostels")) {
  const hostels = await all("hostels");
  const staff: Record<string, unknown>[] = [];
  for (const h of hostels) {
    hostelIds.add(hex(h._id) as string);
    (h.administrators ?? []).forEach((a: Document, position: number) =>
      staff.push({
        id: hex(a._id) ?? newId(),
        hostelId: hex(h._id),
        name: a.name,
        email: a.email,
        role: a.role,
        userId: a.userId ?? null,
        position,
      })
    );
  }
  await upsert(
    "hostels",
    s.hostels,
    hostels.map((h) => ({
      id: hex(h._id),
      name: h.name,
      slug: h.slug,
      gender: h.gender,
      wardenName: h.warden?.name ?? "",
      wardenEmail: h.warden?.email ?? "",
      wardenUserId: h.warden?.userId ?? null,
      createdAt: date(h.createdAt) ?? new Date(),
      updatedAt: date(h.updatedAt) ?? new Date(),
    })),
    ["id"]
  );
  await upsert("hostels.staff", s.hostelStaff, staff, ["id"]);
} else {
  for (const h of await m.collection("hostels").find({}, { projection: { _id: 1 } }).toArray()) hostelIds.add(hex(h._id) as string);
}

const studentIds = new Set<string>();
if (run("hostelstudents")) {
  const rows = [];
  for (const d of await all("hostelstudents")) {
    const hostelId = hex(d.hostelId);
    studentIds.add(hex(d._id) as string);
    rows.push({
      id: hex(d._id),
      rollNumber: d.rollNumber,
      name: d.name,
      email: d.email,
      gender: d.gender ?? "not_specified",
      position: d.position ?? "none",
      cgpi: d.cgpi ?? 0,
      userId: d.userId ?? null,
      hostelId: hostelId && hostelIds.has(hostelId) ? hostelId : null,
      hostelSlug: d.hostelSlug ?? null,
      roomNumber: d.roomNumber ?? "UNKNOWN",
      phoneNumber: d.phoneNumber ?? null,
      banned: d.banned ?? false,
      bannedTill: date(d.bannedTill),
      bannedReason: d.bannedReason ?? null,
      createdAt: date(d.createdAt) ?? new Date(),
      updatedAt: date(d.updatedAt) ?? new Date(),
    });
    if (hostelId && !hostelIds.has(hostelId)) skip("hostelstudents", `${d.rollNumber}: hostel ${hostelId} missing, set to null`);
  }
  await upsert("hostelstudents", s.hostelStudents, rows, ["id"]);
} else {
  for (const d of await m.collection("hostelstudents").find({}, { projection: { _id: 1 } }).toArray()) studentIds.add(hex(d._id) as string);
}

if (run("hostelrooms")) {
  const seen = new Set<string>();
  const rows = [];
  for (const d of await all("hostelrooms")) {
    const key = `${hex(d.hostel)}:${d.roomNumber}`;
    if (seen.has(key)) {
      skip("hostelrooms", `duplicate room ${key}`);
      continue;
    }
    seen.add(key);
    rows.push({
      id: hex(d._id),
      hostelId: hex(d.hostel),
      roomNumber: d.roomNumber,
      capacity: d.capacity,
      occupiedSeats: d.occupied_seats ?? 0,
      hostStudentId: studentIds.has(hex(d.hostStudent) ?? "") ? hex(d.hostStudent) : null,
      isLocked: d.isLocked ?? false,
    });
  }
  await upsert("hostelrooms", s.hostelRooms, rows, ["id"]);
}

if (run("roommembers")) {
  await upsert(
    "roommembers",
    s.roomMembers,
    (await all("roommembers")).map((d) => ({ id: hex(d._id), studentId: hex(d.student), roomId: hex(d.room), hostelId: hex(d.hostel) })),
    ["id"]
  );
}

if (run("allotmentslots")) {
  await upsert(
    "allotmentslots",
    s.allotmentSlots,
    (await all("allotmentslots")).map((d) => ({
      id: hex(d._id),
      hostelId: hex(d.hostelId),
      startingTime: date(d.startingTime),
      endingTime: date(d.endingTime),
      allotedFor: [...new Set<string>(d.allotedFor ?? [])],
    })),
    ["id"]
  );
}

if (run("outpasses")) {
  const rows = [];
  for (const d of await all("outpasses")) {
    if (!studentIds.has(hex(d.student) ?? "") || !hostelIds.has(hex(d.hostel) ?? "")) {
      skip("outpasses", `${hex(d._id)}: student or hostel missing`);
      continue;
    }
    rows.push({
      id: hex(d._id),
      studentId: hex(d.student),
      hostelId: hex(d.hostel),
      roomNumber: d.roomNumber,
      address: d.address,
      reason: d.reason,
      expectedOutTime: date(d.expectedOutTime),
      expectedInTime: date(d.expectedInTime),
      actualOutTime: date(d.actualOutTime),
      actualInTime: date(d.actualInTime),
      validTill: date(d.validTill),
      status: d.status ?? "pending",
      rejectionReason: d.rejectionReason ?? null,
      reviewedBy: d.reviewedBy ?? null,
      reviewedAt: date(d.reviewedAt),
      exitLoggedBy: d.exitLoggedBy ?? null,
      entryLoggedBy: d.entryLoggedBy ?? null,
      createdAt: date(d.createdAt) ?? new Date(),
      updatedAt: date(d.updatedAt) ?? new Date(),
    });
  }
  await upsert("outpasses", s.outpasses, rows, ["id"]);
}

// --- Content ---
if (run("communityposts")) {
  const posts = await all("communityposts");
  const reactions = [];
  for (const p of posts) {
    for (const userId of new Set<string>(p.likes ?? [])) reactions.push({ postId: hex(p._id), userId, kind: "like" });
    for (const userId of new Set<string>(p.savedBy ?? [])) reactions.push({ postId: hex(p._id), userId, kind: "save" });
  }
  await upsert(
    "communityposts",
    s.communityPosts,
    posts.map((p) => ({
      id: hex(p._id),
      title: p.title,
      content: p.content,
      contentJson: p.content_json ?? null,
      category: p.category,
      subCategory: p.subCategory ?? null,
      views: p.views ?? 0,
      authorId: p.author?.id,
      authorName: p.author?.name,
      authorUsername: p.author?.username,
      createdAt: date(p.createdAt) ?? new Date(),
      updatedAt: date(p.updatedAt) ?? new Date(),
    })),
    ["id"]
  );
  await upsert("communityposts.reactions", s.postReactions, reactions, ["postId", "userId", "kind"]);
}

if (run("polls")) {
  const polls = await all("polls");
  const votes = [];
  for (const p of polls)
    for (const v of p.votes ?? [])
      votes.push({ id: hex(v._id) ?? newId(), pollId: hex(p._id), userId: v.userId ?? "", option: v.option, createdAt: date(v.createdAt) ?? new Date() });
  await upsert(
    "polls",
    s.polls,
    polls.map((p) => ({
      id: hex(p._id),
      question: p.question,
      description: p.description ?? null,
      options: p.options,
      multipleChoice: p.multipleChoice ?? false,
      closesAt: date(p.closesAt),
      createdBy: p.createdBy,
      createdAt: date(p.createdAt) ?? new Date(),
      updatedAt: date(p.updatedAt) ?? new Date(),
    })),
    ["id"]
  );
  await upsert("polls.votes", s.pollVotes, votes, ["id"]);
}

if (run("announcements")) {
  await upsert(
    "announcements",
    s.announcements,
    (await all("announcements")).map((d) => ({
      id: hex(d._id),
      title: d.title,
      content: d.content,
      relatedFor: d.relatedFor,
      expiresAt: date(d.expiresAt) ?? new Date(),
      createdById: d.createdBy?.id ?? "",
      createdByName: d.createdBy?.name ?? "",
      createdByUsername: d.createdBy?.username ?? "",
      createdAt: date(d.createdAt) ?? new Date(),
      updatedAt: date(d.updatedAt) ?? new Date(),
    })),
    ["id"]
  );
}

if (run("events")) {
  await upsert(
    "events",
    s.events,
    (await all("events")).map((d) => ({
      id: hex(d._id),
      title: d.title,
      description: d.description ?? null,
      links: d.links ?? [],
      time: date(d.time),
      endDate: date(d.endDate),
      eventType: d.eventType,
      location: d.location ?? null,
      createdAt: date(d.createdAt) ?? new Date(),
      updatedAt: date(d.updatedAt) ?? new Date(),
    })),
    ["id"]
  );
}

if (run("timetables")) {
  const rows = [];
  for (const d of await all("timetables")) {
    const schedule = s.timetableScheduleSchema.safeParse(d.schedule ?? []);
    if (!schedule.success) {
      skip("timetables", `${hex(d._id)}: ${schedule.error.issues[0]?.message}`);
      continue;
    }
    rows.push({
      id: hex(d._id),
      departmentCode: d.department_code,
      sectionName: d.sectionName,
      year: d.year,
      semester: d.semester,
      schedule: schedule.data,
      author: d.author,
      status: d.status ?? "draft",
      createdAt: date(d.createdAt) ?? new Date(),
      updatedAt: date(d.updatedAt) ?? new Date(),
    });
  }
  await upsert("timetables", s.timetables, rows, ["id"]);
}

// Collections with no model in code: archived as JSON, not migrated.
if (run("archive")) {
  mkdirSync(".local/mongo-archive", { recursive: true });
  for (const name of ["courses", "rooms", "files", "whisperposts", "whispers", "clubs", "clubprojects", "clubevents", "clubmembers", "communitycomments"]) {
    const docs = await all(name).catch(() => []);
    writeFileSync(`.local/mongo-archive/${name}.json`, JSON.stringify(docs, null, 1));
    report[`archive.${name}`] = { read: docs.length, written: docs.length, skipped: [] };
  }
}

await mongo.close();
console.table(
  Object.entries(report).map(([name, r]) => ({ name, read: r.read, written: dryRun ? "dry run" : r.written, skipped: r.skipped.length }))
);
for (const [name, r] of Object.entries(report)) for (const why of r.skipped.slice(0, 10)) console.log(`skip ${name}: ${why}`);
