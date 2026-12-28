import { createServerFn } from "@tanstack/react-start";

import { inArray } from "drizzle-orm";
import { z } from "zod";
import { isValidRollNumber } from "~/constants";
import { db } from "~/db/connect";
import { results } from "~/db/schema";
import { importFreshers, UnresolvedFreshersError } from "~/lib/results/admin";
import { guarded, ReportedError } from "../guard";

const MAX_ROWS = 3000;
const MAX_CHUNK = 200;

const rowSchema = z.object({
  row: z.number().int().positive(),
  name: z.string().max(200),
  rollNo: z.string().max(40),
  gender: z.enum(["male", "female", "not_specified"]),
});

export type ImportRow = z.infer<typeof rowSchema>;
export type SkippedRow = { row: number; rollNo: string; reason: string };

async function existingRollNos(rollNos: string[]) {
  if (rollNos.length === 0) return new Set<string>();
  const rows = await db
    .select({ rollNo: results.rollNo })
    .from(results)
    .where(inArray(results.rollNo, rollNos));
  return new Set(rows.map((r) => r.rollNo));
}

/** Dry run: nothing is written. Splits rows into ready and skipped, with a reason per skipped row. */
const previewFreshersImportServerFn = createServerFn({ method: "POST" })
  .validator((args: [ImportRow[]]) => args)
  .handler(async ({ data: [input] }) => {
    return guarded("Couldn't check the rows", async () => {
      const rows = z.array(rowSchema).max(MAX_ROWS).parse(input);
      const ready: ImportRow[] = [];
      const skipped: SkippedRow[] = [];
      const firstSeen = new Map<string, number>();

      for (const raw of rows) {
        const row = {
          ...raw,
          name: raw.name.trim().replace(/\s+/g, " "),
          rollNo: raw.rollNo.trim().toLowerCase(),
        };
        if (!row.rollNo) {
          skipped.push({
            row: row.row,
            rollNo: "",
            reason: "Roll number is empty",
          });
        } else if (!isValidRollNumber(row.rollNo)) {
          skipped.push({
            row: row.row,
            rollNo: row.rollNo,
            reason: "Roll number should look like 25bcs001",
          });
        } else if (!row.name) {
          skipped.push({
            row: row.row,
            rollNo: row.rollNo,
            reason: "Name is empty",
          });
        } else if (firstSeen.has(row.rollNo)) {
          skipped.push({
            row: row.row,
            rollNo: row.rollNo,
            reason: `Duplicate of row ${firstSeen.get(row.rollNo)}`,
          });
        } else {
          firstSeen.set(row.rollNo, row.row);
          ready.push(row);
        }
      }

      const existing = await existingRollNos(ready.map((r) => r.rollNo));
      const fresh = ready.filter((r) => !existing.has(r.rollNo));
      for (const r of ready) {
        if (existing.has(r.rollNo)) {
          skipped.push({
            row: r.row,
            rollNo: r.rollNo,
            reason: "Already in the database",
          });
        }
      }
      skipped.sort((a, b) => a.row - b.row);
      return { ready: fresh, skipped };
    });
  });

export const previewFreshersImport = async (input: ImportRow[]) => {
  const result = await previewFreshersImportServerFn({ data: [input] });
  return result;
};

// Re-checked per chunk, since rows may have been added after the preview.
const importFreshersChunkServerFn = createServerFn({ method: "POST" })
  .validator((args: [ImportRow[]]) => args)
  .handler(async ({ data: [input] }) => {
    return guarded("Import request failed", async () => {
      const rows = z.array(rowSchema).min(1).max(MAX_CHUNK).parse(input);
      const valid = rows.filter(
        (r) => isValidRollNumber(r.rollNo) && r.name.trim()
      );
      const existing = await existingRollNos(valid.map((r) => r.rollNo));
      const toInsert = valid.filter((r) => !existing.has(r.rollNo));
      const skipped: SkippedRow[] = rows
        .filter((r) => !toInsert.includes(r))
        .map((r) => ({
          row: r.row,
          rollNo: r.rollNo,
          reason: existing.has(r.rollNo)
            ? "Already in the database"
            : "Invalid row",
        }));

      if (toInsert.length > 0) {
        try {
          await importFreshers(
            toInsert.map(({ name, rollNo, gender }) => ({
              name,
              rollNo,
              gender,
            }))
          );
        } catch (err) {
          if (err instanceof UnresolvedFreshersError) {
            throw new ReportedError(err.message);
          }
          throw err;
        }
      }
      return { imported: toInsert.length, skipped };
    });
  });

export const importFreshersChunk = async (input: ImportRow[]) => {
  const result = await importFreshersChunkServerFn({ data: [input] });
  return result;
};
