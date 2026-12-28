import { and, asc, desc, eq, exists, inArray, or, type SQL } from "drizzle-orm";
import { db } from "~/db/connect";
import {
  type HostelRow,
  type HostelStaffRow,
  hostelStaff,
  hostelStudents,
  hostels,
  outpasses,
} from "~/db/schema";
import type { HostelType, OutPassType } from "~/types/hostel";

// Server-only Drizzle helpers shared by the hostel actions and routes; never mark this "use server".

export function toHostel(
  row: HostelRow,
  staff: Pick<HostelStaffRow, "name" | "email" | "role" | "userId">[]
): HostelType {
  return {
    _id: row.id,
    name: row.name,
    slug: row.slug,
    gender: row.gender,
    warden: {
      name: row.wardenName,
      email: row.wardenEmail,
      userId: row.wardenUserId,
    },
    administrators: staff.map(({ name, email, role, userId }) => ({
      name,
      email,
      role,
      userId,
    })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Hostels with `warden` and `administrators` rebuilt from the row and its `hostel_staff`. */
export async function loadHostels(where?: SQL): Promise<HostelType[]> {
  const rows = await db
    .select()
    .from(hostels)
    .where(where)
    .orderBy(asc(hostels.name));
  if (rows.length === 0) return [];
  const staff = await db
    .select()
    .from(hostelStaff)
    .where(
      inArray(
        hostelStaff.hostelId,
        rows.map((r) => r.id)
      )
    )
    .orderBy(asc(hostelStaff.position));
  return rows.map((row) =>
    toHostel(
      row,
      staff.filter((s) => s.hostelId === row.id)
    )
  );
}

export async function loadHostel(where: SQL): Promise<HostelType | null> {
  const [hostel] = await loadHostels(where);
  return hostel ?? null;
}

/** Was the Mongo `$or` over `warden.*` and `administrators.*`: account id or one of the given emails. */
export function staffMatch(userId: string, emails: string[]): SQL {
  return or(
    eq(hostels.wardenUserId, userId),
    inArray(hostels.wardenEmail, emails),
    exists(
      db
        .select({ one: hostelStaff.id })
        .from(hostelStaff)
        .where(
          and(
            eq(hostelStaff.hostelId, hostels.id),
            or(
              eq(hostelStaff.userId, userId),
              inArray(hostelStaff.email, emails)
            )
          )
        )
    )
  ) as SQL;
}

/** Outpasses with `student` and `hostel` joined in the shape the old populate() returned. */
export async function findOutpasses(
  where: SQL,
  opts: { limit: number; offset?: number; oldestFirst?: boolean }
): Promise<OutPassType[]> {
  const rows = await db
    .select({
      outpass: outpasses,
      student: {
        _id: hostelStudents.id,
        name: hostelStudents.name,
        email: hostelStudents.email,
        rollNumber: hostelStudents.rollNumber,
      },
      hostel: {
        _id: hostels.id,
        name: hostels.name,
        slug: hostels.slug,
        gender: hostels.gender,
      },
    })
    .from(outpasses)
    .innerJoin(hostelStudents, eq(hostelStudents.id, outpasses.studentId))
    .innerJoin(hostels, eq(hostels.id, outpasses.hostelId))
    .where(where)
    .orderBy(
      opts.oldestFirst ? asc(outpasses.createdAt) : desc(outpasses.createdAt)
    )
    .limit(opts.limit)
    .offset(opts.offset ?? 0);
  return rows.map(({ outpass, student, hostel }) =>
    toOutPass(outpass, student, hostel)
  );
}

function toOutPass(
  row: typeof outpasses.$inferSelect,
  student: OutPassType["student"],
  hostel: OutPassType["hostel"]
): OutPassType {
  const { id, studentId, hostelId, ...rest } = row;
  return { ...rest, _id: id, student, hostel };
}
