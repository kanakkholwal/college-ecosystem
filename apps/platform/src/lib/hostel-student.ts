import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { genderSchema } from "~/constants";
import { db } from "~/db/connect";
import { type HostelStudentRow, hostelStudents, results } from "~/db/schema";
import type { HostelStudentJson } from "~/types/hostel";

const getHostelStudentSchema = z.object({
  name: z.string(),
  email: z.string().email(),
  rollNo: z.string(),
  gender: genderSchema.optional(),
  cgpi: z.number(),
});

/**
 * Finds or creates the hostel record for a signing-up student.
 * Unauthenticated by design, so it lives outside "use server" files where it would be a public action.
 */
export async function getHostelStudent(
  payload: z.infer<typeof getHostelStudentSchema>
): Promise<HostelStudentJson | null> {
  const response = getHostelStudentSchema.safeParse(payload);
  if (!response.success) {
    throw new Error("Invalid hostel student payload");
  }
  const data = response.data;

  try {
    const [existing] = await db
      .select()
      .from(hostelStudents)
      .where(eq(hostelStudents.email, data.email))
      .limit(1);
    if (existing) return toHostelStudentJson(existing);

    const [created] = await db
      .insert(hostelStudents)
      .values({
        name: data.name,
        email: data.email,
        rollNumber: data.rollNo,
        position: "none",
        roomNumber: "UNKNOWN",
        // Missing gender fails the NOT NULL like the Mongo required check did.
        gender: data.gender as HostelStudentRow["gender"],
        cgpi: data.cgpi,
        hostelId: null,
      })
      .returning();
    // Was the HostelStudent post-save hook: fill a result's unknown gender from the new record.
    await db
      .update(results)
      .set({ gender: created.gender })
      .where(
        and(
          eq(results.rollNo, created.rollNumber),
          eq(results.gender, "not_specified")
        )
      );
    return toHostelStudentJson(created);
  } catch (err) {
    console.error("Failed to fetch student", err);
    return null;
  }
}

function toHostelStudentJson(row: HostelStudentRow): HostelStudentJson {
  const { id, ...rest } = row;
  return { ...rest, _id: id };
}
