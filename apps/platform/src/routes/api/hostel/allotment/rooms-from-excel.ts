import { createFileRoute } from "@tanstack/react-router";
import { readSheet } from "read-excel-file/universal";
import { z } from "zod";
import { authorizeHostelManager } from "~/lib/hostel-access";
import { allotRooms, toRoleMapping } from "~/lib/hostel-room-allotment";

// Rooms are materialised one object per seat group, so an uncapped count can exhaust memory.
const MAX_ROOMS = 5000;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const allotmentBodySchema = z.object({
  roomDistribution: z
    .record(z.string().regex(/^\d+$/), z.number().int().min(0).max(MAX_ROOMS))
    .refine(
      (d) => Object.values(d).reduce((sum, n) => sum + n, 0) <= MAX_ROOMS,
      `At most ${MAX_ROOMS} rooms`
    ),
  fieldMapping: z.record(z.string(), z.string()),
  gender: z.string().min(1),
  soePriority: z.string().optional(),
  extraFields: z.array(z.string()).max(50),
});

const fail = (message: string, status: number) =>
  Response.json({ error: true, message, data: null }, { status });

function parseJson(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string") return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

const cellText = (value: unknown) =>
  value instanceof Date ? value.toISOString() : String(value);

/** Header row keys each record; empty cells are left out, as the old XLSX sheet_to_json did. */
async function sheetToRecords(file: Blob) {
  const [headers = [], ...rows] = await readSheet(file);
  return rows.flatMap((row) => {
    const record: Record<string, string> = {};
    headers.forEach((header, col) => {
      const value = row[col];
      if (header === null || value === null || value === "") return;
      record[cellText(header).trim()] = cellText(value);
    });
    return Object.keys(record).length > 0 ? [record] : [];
  });
}

/** A warden's fresher sheet in, a room-wise allotment out. Was apps/server's rooms-from-excel. */
async function POST(request: Request) {
  const slug = new URL(request.url).searchParams.get("slug");
  if (!slug) return fail("No hostel given", 400);
  const access = await authorizeHostelManager(slug);
  if (!access.ok) return fail(access.error, access.status);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Send the sheet as a file upload", 400);
  }
  const file = form.get("file");
  if (!(file instanceof Blob)) return fail("Excel file required", 400);
  if (file.size > MAX_FILE_BYTES) return fail("The sheet is over 5 MB", 413);

  const parsed = allotmentBodySchema.safeParse({
    roomDistribution: parseJson(form.get("roomDistribution")),
    fieldMapping: parseJson(form.get("fieldMapping")),
    gender: form.get("gender"),
    soePriority: form.get("soePriority") ?? undefined,
    extraFields: parseJson(form.get("extraFields") ?? "[]"),
  });
  if (!parsed.success) {
    return fail(
      `Invalid allotment options: ${parsed.error.issues.map((issue) => issue.path.join(".") || issue.message).join(", ")}`,
      400
    );
  }
  const { roomDistribution, fieldMapping, gender, soePriority, extraFields } =
    parsed.data;

  let students: Record<string, string>[];
  try {
    students = await sheetToRecords(file);
  } catch {
    return fail("Couldn't read that file. Upload an .xlsx sheet.", 400);
  }

  try {
    const allocation = allotRooms(
      students,
      roomDistribution,
      toRoleMapping(fieldMapping),
      gender,
      soePriority,
      extraFields
    );
    return Response.json(
      { success: true, allocation },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[rooms-from-excel] allotment failed", err);
    return fail("Room allotment failed on the server", 500);
  }
}

export const Route = createFileRoute("/api/hostel/allotment/rooms-from-excel")({
  server: {
    handlers: {
      POST: ({ request }) => POST(request),
    },
  },
});
