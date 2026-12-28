import { createServerFn } from "@tanstack/react-start";
import { invalidateRouter } from "~/lib/router-ref";

import { format } from "date-fns";
import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  inArray,
  isNotNull,
  isNull,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import { ROLES_ENUMS } from "~/constants";
import { isValidRollNumber } from "~/constants/core.departments";
import {
  createHostelSchema,
  toHostelId,
  updateHostelAbleStudentSchema,
} from "~/constants/hostel_n_outpass";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import {
  type HostelStudentRow,
  hostelRooms,
  hostelStaff,
  hostelStudents,
  hostels,
  outpasses,
  results,
} from "~/db/schema";
import {
  type ActionResult,
  fail,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import {
  authorizeHostelManager,
  findStaffHostel,
  getHostelSession,
  hasRole,
  isCampusWide,
} from "~/lib/hostel-access";
import { loadHostel, loadHostels } from "~/lib/hostel-db";
import { fetchHostelsFromSite } from "~/lib/hostel-site";
import { isUniqueViolation } from "~/lib/pg-errors";
import { orgConfig } from "~/project.config";
import type {
  HostelStudentJson,
  HostelStudentType,
  HostelType,
  RawHostelType,
} from "~/types/hostel";

// dashboard.admin.ts matches this text to skip users without a hostel record.
const HOSTEL_STUDENT_NOT_FOUND = "Hostel student not found";
const HOSTEL_NOT_FOUND = "Hostel not found";
const ROW_LIMIT_MESSAGE = "Upload between 1 and 2000 rows";
const DUPLICATE_SLUG = "A hostel with this slug already exists";

function toHostelStudentJson(row: HostelStudentRow): HostelStudentJson {
  const { id, ...rest } = row;
  return { ...rest, _id: id };
}

type NewHostel = Pick<RawHostelType, "name" | "slug" | "gender" | "warden"> & {
  administrators: {
    name?: string;
    email: string;
    role: RawHostelType["administrators"][number]["role"];
    userId: string | null;
  }[];
};

/** Writes hostels and their staff rows in one transaction; a taken slug surfaces as DUPLICATE_SLUG. */
async function insertHostels(list: NewHostel[]) {
  try {
    await db.transaction(async (tx) => {
      for (const h of list) {
        const [row] = await tx
          .insert(hostels)
          .values({
            name: h.name,
            slug: h.slug,
            gender: h.gender,
            wardenName: h.warden.name,
            wardenEmail: h.warden.email,
            wardenUserId: h.warden.userId ?? null,
          })
          .returning({ id: hostels.id });
        const staff = [
          ...new Map(h.administrators.map((a) => [a.email, a])).values(),
        ];
        if (staff.length === 0) continue;
        await tx.insert(hostelStaff).values(
          staff.map((a, position) => ({
            hostelId: row.id,
            // The add-hostel form sends no names; Mongo rejected those rows outright.
            name: a.name || a.email.split("@")[0],
            email: a.email,
            role: a.role,
            userId: a.userId ?? null,
            position,
          }))
        );
      }
    });
  } catch (err) {
    if (isUniqueViolation(err, "hostels_slug_unique")) {
      throw new UserFacingError(DUPLICATE_SLUG);
    }
    throw err;
  }
}

async function requireCampusWide() {
  const session = await getHostelSession();
  if (!session?.user || !isCampusWide(session.user)) {
    throw new UserFacingError("Only admins and the chief warden can do this");
  }
  return session;
}

const createHostelServerFn = createServerFn({ method: "POST", strict: false })
  .validator((args: unknown) => args as [z.infer<typeof createHostelSchema>])
  .handler(async ({ data: [data] }): Promise<ActionResult<null>> => {
    return runAction("Couldn't add the hostel", async () => {
      await requireCampusWide();
      const response = createHostelSchema.safeParse(data);
      if (!response.success) {
        throw new UserFacingError(
          response.error.issues[0]?.message ?? "Check the hostel details"
        );
      }
      await insertHostels([response.data]);
      return null;
    });
  });

export const createHostel = async (
  data: z.infer<typeof createHostelSchema>
) => {
  const result = await createHostelServerFn({ data: [data] });
  await invalidateRouter();
  return result;
};

// dashboard.admin.ts calls this after its own admin check; the guard keeps the endpoint closed.
const updateHostelStudentServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator(
    (args: unknown) =>
      args as [string, z.infer<typeof updateHostelAbleStudentSchema>]
  )
  .handler(async ({ data: [email, data] }): Promise<ActionResult<string>> => {
    return runAction("Couldn't update the hostel student", async () => {
      const session = await getHostelSession();
      if (
        !session?.user ||
        !hasRole(session.user, [
          ROLES_ENUMS.ADMIN,
          ROLES_ENUMS.MODERATOR,
          ROLES_ENUMS.CHIEF_WARDEN,
        ])
      ) {
        throw new UserFacingError("Unauthorized");
      }
      const response = updateHostelAbleStudentSchema.safeParse(data);
      if (!response.success) {
        throw new UserFacingError("Invalid schema has passed");
      }
      const changes = Object.fromEntries(
        Object.entries(response.data).filter(([, v]) => v !== undefined)
      ) as Partial<HostelStudentRow>;
      await db.transaction(async (tx) => {
        const fields = {
          rollNumber: hostelStudents.rollNumber,
          gender: hostelStudents.gender,
        };
        const [student] =
          Object.keys(changes).length > 0
            ? await tx
                .update(hostelStudents)
                .set(changes)
                .where(eq(hostelStudents.email, email))
                .returning(fields)
            : await tx
                .select(fields)
                .from(hostelStudents)
                .where(eq(hostelStudents.email, email))
                .limit(1);
        if (!student) throw new UserFacingError(HOSTEL_STUDENT_NOT_FOUND);
        // Was the HostelStudent post-save hook: fill a result's unknown gender.
        await tx
          .update(results)
          .set({ gender: student.gender })
          .where(
            and(
              eq(results.rollNo, student.rollNumber),
              eq(results.gender, "not_specified")
            )
          );
      });
      return "Hostel student updated successfully";
    });
  });

export const updateHostelStudent = async (
  email: string,
  data: z.infer<typeof updateHostelAbleStudentSchema>
) => {
  const result = await updateHostelStudentServerFn({ data: [email, data] });
  return result;
};

const getHostelServerFn = createServerFn({ method: "POST", strict: false })
  .validator((args: unknown) => args as [string])
  .handler(
    async ({
      data: [slug],
    }): Promise<ActionResult<HostelType & { students: { count: number } }>> => {
      return runAction("Failed to fetch hostel", async () => {
        const hostel = await loadHostel(eq(hostels.slug, slug));
        if (!hostel) throw new UserFacingError(HOSTEL_NOT_FOUND);
        const count = await db.$count(
          hostelStudents,
          eq(hostelStudents.hostelId, hostel._id)
        );
        return { ...hostel, students: { count } };
      });
    }
  );

export const getHostel = async (slug: string) => {
  const result = await getHostelServerFn({ data: [slug] });
  return result;
};

const getHostelByIdServerFn = createServerFn({ method: "POST", strict: false })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [id] }): Promise<ActionResult<HostelType>> => {
    if (!isEntityId(id)) return fail(HOSTEL_NOT_FOUND);
    return runAction("Failed to fetch hostel", async () => {
      const hostel = await loadHostel(eq(hostels.id, id));
      if (!hostel) throw new UserFacingError(HOSTEL_NOT_FOUND);
      return hostel;
    });
  });

export const getHostelById = async (id: string) => {
  const result = await getHostelByIdServerFn({ data: [id] });
  return result;
};

interface getHostelByUserType {
  success: boolean;
  message: string;
  hostel: HostelType | null;
  hosteler: HostelStudentType | null;
  inCharge: boolean;
}

const denied = (message: string): getHostelByUserType => ({
  success: false,
  hostel: null,
  message,
  hosteler: null,
  inCharge: false,
});

const bannedMessage = (bannedTill?: Date | null) =>
  `User is banned from accessing hostel features till ${bannedTill ? format(new Date(bannedTill), "dd/MM/yyyy HH:mm:ss") : "unknown"}`;

async function findHostelerByEmail(
  email: string
): Promise<HostelStudentType | null> {
  const emails = [...new Set([email.trim(), email.trim().toLowerCase()])];
  const [row] = await db
    .select({
      student: getTableColumns(hostelStudents),
      hostel: {
        _id: hostels.id,
        name: hostels.name,
        slug: hostels.slug,
        gender: hostels.gender,
      },
    })
    .from(hostelStudents)
    .leftJoin(hostels, eq(hostels.id, hostelStudents.hostelId))
    .where(inArray(hostelStudents.email, emails))
    .limit(1);
  if (!row) return null;
  const { id, hostelId, ...rest } = row.student;
  return { ...rest, _id: id, hostelId: row.hostel };
}

/** Staff: the hostel listing their account id or primary email. Students: their own record's hostel. */
const getHostelByUserServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: unknown) => args as [string | undefined])
  .handler(async ({ data: [slug] }): Promise<getHostelByUserType> => {
    try {
      const session = await getHostelSession();
      if (!session?.user) return denied("Session not found");
      const user = session.user;

      if (slug) {
        const access = await authorizeHostelManager(slug);
        if (access.ok) {
          return {
            success: true,
            hostel: access.hostel,
            message: "User is allowed to access hostel features",
            hosteler: null,
            inCharge: true,
          };
        }
        if (access.status === 404) return denied(access.error);
      }

      const staffHostel = await findStaffHostel(user);
      if (staffHostel && (!slug || staffHostel.slug === slug)) {
        return {
          success: true,
          hostel: staffHostel,
          message: "User is allowed to access hostel features",
          hosteler: null,
          inCharge: true,
        };
      }

      const hosteler = await findHostelerByEmail(user.email);
      const hostelRef = hosteler?.hostelId;
      if (!hosteler || !hostelRef) return denied(HOSTEL_NOT_FOUND);
      const hostel = await loadHostel(eq(hostels.id, hostelRef._id));
      if (!hostel || (slug && hostelRef.slug !== slug)) {
        return denied(HOSTEL_NOT_FOUND);
      }
      if (hosteler.banned) {
        return {
          success: false,
          hostel,
          message: bannedMessage(hosteler.bannedTill),
          hosteler,
          inCharge: false,
        };
      }
      return {
        success: true,
        hostel,
        message: "User is allowed to access hostel features",
        hosteler,
        inCharge: false,
      };
    } catch (err) {
      console.error("Failed to fetch hostel", err);
      throw new Error("Failed to fetch hostel");
    }
  });

export const getHostelByUser = async (slug?: string | undefined) => {
  const result = await getHostelByUserServerFn({ data: [slug] });
  return result;
};

const getHostelForStudentServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: unknown) => args as [string | undefined])
  .handler(async ({ data: [slug] }): Promise<getHostelByUserType> => {
    try {
      const session = await getHostelSession();
      if (!session?.user) return denied("Session not found");
      const user = session.user;
      const isAdmin = user.role === ROLES_ENUMS.ADMIN;
      if (!user.other_roles?.includes(ROLES_ENUMS.STUDENT) && !isAdmin) {
        return denied("User is not access hostel features or is not a student");
      }

      if (isAdmin && slug) {
        const hostel = await loadHostel(eq(hostels.slug, slug));
        if (!hostel) return denied("Hostel not found");
        return {
          success: true,
          hostel,
          message: "User is allowed to access hostel features",
          hosteler: null,
          inCharge: true,
        };
      }

      const hosteler = await findHostelerByEmail(user.email);
      let hostelId = hosteler?.hostelId?._id;

      // Admins set users.hostelId; link a record that has none yet.
      const assignedHostelId = toHostelId(user.hostelId);
      if (hosteler && !hostelId && assignedHostelId) {
        await db
          .update(hostelStudents)
          .set({ hostelId: assignedHostelId })
          .where(
            and(
              eq(hostelStudents.id, hosteler._id),
              isNull(hostelStudents.hostelId)
            )
          );
        hostelId = assignedHostelId;
      }

      if (!hosteler || !hostelId) {
        return denied("Student does not have a hostel assigned");
      }
      const hostel = await loadHostel(eq(hostels.id, hostelId));
      if (!hostel) {
        return {
          ...denied("Assigned hostel not found for the hosteler"),
          hosteler,
        };
      }
      if (hosteler.banned) {
        return {
          success: false,
          hostel,
          message: bannedMessage(hosteler.bannedTill),
          hosteler,
          inCharge: false,
        };
      }
      return {
        success: true,
        hostel,
        message: "User is allowed to access hostel features",
        hosteler,
        inCharge: false,
      };
    } catch (err) {
      console.error("Failed to fetch hostel", err);
      throw new Error("Failed to fetch hostel");
    }
  });

export const getHostelForStudent = async (slug?: string | undefined) => {
  const result = await getHostelForStudentServerFn({ data: [slug] });
  return result;
};

const getHostelsServerFn = createServerFn({
  method: "POST",
  strict: false,
}).handler(async (): Promise<ActionResult<HostelType[]>> => {
  return runAction("Failed to load hostels", () => loadHostels());
});

export const getHostels = async () => {
  const result = await getHostelsServerFn();
  return result;
};

const getHostelsStatsServerFn = createServerFn({
  method: "POST",
  strict: false,
}).handler(
  async (): Promise<
    ActionResult<{ hostels: HostelType[]; totalStudents: number }>
  > => {
    return runAction("Failed to load hostels", async () => {
      const [list, totalStudents] = await Promise.all([
        loadHostels(),
        db.$count(hostelStudents, isNotNull(hostelStudents.hostelId)),
      ]);
      return { hostels: list, totalStudents };
    });
  }
);

export const getHostelsStats = async () => {
  const result = await getHostelsStatsServerFn();
  return result;
};

const importHostelsFromSiteServerFn = createServerFn({
  method: "POST",
  strict: false,
}).handler(async (): Promise<ActionResult<string>> => {
  return runAction("Failed to import hostels", async () => {
    await requireCampusWide();
    const res = await fetchHostelsFromSite();
    if (!res.ok) {
      throw new UserFacingError(
        res.message || "Some error occurred while fetching hostels"
      );
    }
    const incoming = res.hostels;
    const existing = incoming.length
      ? await db
          .select({ slug: hostels.slug })
          .from(hostels)
          .where(
            inArray(
              hostels.slug,
              incoming.map((h) => h.slug)
            )
          )
      : [];
    const taken = new Set(existing.map((h) => h.slug));
    const fresh = incoming
      .filter((h) => !taken.has(h.slug))
      .map(({ name, slug, gender, warden, administrators }) => ({
        name,
        slug,
        gender,
        warden: { name: warden.name, email: warden.email, userId: null },
        // An unknown role fails the staff CHECK and rolls the import back, as Mongo's enum did.
        administrators: administrators.map((a) => ({
          name: a.name,
          email: a.email,
          role: a.role as NewHostel["administrators"][number]["role"],
          userId: null,
        })),
      }));
    if (fresh.length) await insertHostels(fresh);
    return fresh.length === 0
      ? "All hostels on the college site are already imported"
      : `${fresh.length} hostels imported`;
  });
});

export const importHostelsFromSite = async () => {
  const result = await importHostelsFromSiteServerFn();
  await invalidateRouter();
  return result;
};

export type HostelOverviewStats = {
  pendingOutpasses: number;
  outNow: number;
  residents: number;
  banned: number;
  rooms: number;
  beds: number;
  occupiedBeds: number;
};

const getHostelOverviewServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: unknown) => args as [string])
  .handler(
    async ({ data: [slug] }): Promise<ActionResult<HostelOverviewStats>> => {
      return runAction("Failed to load numbers", async () => {
        const access = await authorizeHostelManager(slug);
        if (!access.ok) throw new UserFacingError(access.error);
        const hostelId = access.hostel._id;
        const [[passes], [students], [rooms]] = await Promise.all([
          db
            .select({
              pending: sql<number>`(count(*) filter (where ${outpasses.status} = 'pending'))::int`,
              outNow: sql<number>`(count(*) filter (where ${outpasses.status} = 'in_use'))::int`,
            })
            .from(outpasses)
            .where(eq(outpasses.hostelId, hostelId)),
          db
            .select({
              residents: sql<number>`count(*)::int`,
              banned: sql<number>`(count(*) filter (where ${hostelStudents.banned}))::int`,
            })
            .from(hostelStudents)
            .where(eq(hostelStudents.hostelId, hostelId)),
          db
            .select({
              rooms: sql<number>`count(*)::int`,
              beds: sql<number>`coalesce(sum(${hostelRooms.capacity}), 0)::int`,
              occupiedBeds: sql<number>`coalesce(sum(${hostelRooms.occupiedSeats}), 0)::int`,
            })
            .from(hostelRooms)
            .where(eq(hostelRooms.hostelId, hostelId)),
        ]);
        return {
          pendingOutpasses: passes?.pending ?? 0,
          outNow: passes?.outNow ?? 0,
          residents: students?.residents ?? 0,
          banned: students?.banned ?? 0,
          rooms: rooms?.rooms ?? 0,
          beds: rooms?.beds ?? 0,
          occupiedBeds: rooms?.occupiedBeds ?? 0,
        };
      });
    }
  );

export const getHostelOverview = async (slug: string) => {
  const result = await getHostelOverviewServerFn({ data: [slug] });
  return result;
};

// --- Residents ---

export type HostelResident = {
  _id: string;
  name: string;
  rollNumber: string;
  email: string;
  roomNumber: string;
  cgpi: number | null;
  banned: boolean;
  bannedTill: string | null;
};

const getHostelResidentsServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: unknown) => args as [string])
  .handler(
    async ({ data: [slug] }): Promise<ActionResult<HostelResident[]>> => {
      return runAction("Failed to load residents", async () => {
        const access = await authorizeHostelManager(slug);
        if (!access.ok) throw new UserFacingError(access.error);
        const residents = await db
          .select({
            _id: hostelStudents.id,
            name: hostelStudents.name,
            rollNumber: hostelStudents.rollNumber,
            email: hostelStudents.email,
            roomNumber: hostelStudents.roomNumber,
            cgpi: hostelStudents.cgpi,
            banned: hostelStudents.banned,
            bannedTill: hostelStudents.bannedTill,
          })
          .from(hostelStudents)
          .where(eq(hostelStudents.hostelId, access.hostel._id))
          .orderBy(asc(hostelStudents.rollNumber));
        return residents.map((r) => ({
          ...r,
          cgpi: r.cgpi > 0 ? r.cgpi : null,
          bannedTill: r.bannedTill?.toISOString() ?? null,
        }));
      });
    }
  );

export const getHostelResidents = async (slug: string) => {
  const result = await getHostelResidentsServerFn({ data: [slug] });
  return result;
};

const getStudentsByHostelIdServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: unknown) => args as [string])
  .handler(
    async ({
      data: [hostelId],
    }): Promise<ActionResult<HostelStudentJson[]>> => {
      return runAction("Failed to fetch students", async () => {
        const access = await authorizeHostelManager(hostelId, "id");
        if (!access.ok) throw new UserFacingError(access.error);
        const students = await db
          .select()
          .from(hostelStudents)
          .where(eq(hostelStudents.hostelId, access.hostel._id))
          .orderBy(desc(hostelStudents.cgpi), asc(hostelStudents.createdAt));
        return students.map(toHostelStudentJson);
      });
    }
  );

export const getStudentsByHostelId = async (hostelId: string) => {
  const result = await getStudentsByHostelIdServerFn({ data: [hostelId] });
  return result;
};

const importRowSchema = z.object({
  rollNo: z
    .string()
    .trim()
    .toLowerCase()
    .refine(isValidRollNumber, "Not a valid roll number"),
  name: z.string().trim().min(2, "Name is missing"),
  cgpi: z.coerce
    .number({ message: "CGPI must be a number" })
    .min(0, "CGPI can't be negative")
    .max(10, "CGPI can't be above 10"),
});

export type ResidentImportRow = { rollNo: string; name: string; cgpi: unknown };

export type ResidentImportRowResult = {
  row: number;
  rollNo: string;
  name: string;
  cgpi: number | null;
  status: "new" | "update" | "move" | "invalid" | "duplicate";
  message?: string;
};

async function planResidentImport(hostelId: string, rows: ResidentImportRow[]) {
  const seen = new Set<string>();
  const parsed = rows.map((raw, index) => {
    const result = importRowSchema.safeParse(raw);
    const base = {
      row: index + 1,
      rollNo: String(raw.rollNo ?? "").trim(),
      name: String(raw.name ?? "").trim(),
      cgpi: null as number | null,
    };
    if (!result.success) {
      return {
        ...base,
        status: "invalid" as const,
        message: result.error.issues[0]?.message ?? "Invalid row",
      };
    }
    if (seen.has(result.data.rollNo)) {
      return {
        ...base,
        cgpi: result.data.cgpi,
        status: "duplicate" as const,
        message: "Roll number appears earlier in the file",
      };
    }
    seen.add(result.data.rollNo);
    return { ...base, ...result.data, status: "new" as const };
  });

  const valid = parsed.filter((r) => r.status === "new");
  const rollNos = valid.flatMap((r) => [r.rollNo, r.rollNo.toUpperCase()]);
  const existing = rollNos.length
    ? await db
        .select({
          rollNumber: hostelStudents.rollNumber,
          hostelId: hostelStudents.hostelId,
          hostelName: hostels.name,
        })
        .from(hostelStudents)
        .leftJoin(hostels, eq(hostels.id, hostelStudents.hostelId))
        .where(inArray(hostelStudents.rollNumber, rollNos))
    : [];
  const byRoll = new Map(existing.map((s) => [s.rollNumber.toLowerCase(), s]));

  const plan: (ResidentImportRowResult & { dbRoll?: string })[] = parsed.map(
    (row) => {
      if (row.status !== "new") return row;
      const match = byRoll.get(row.rollNo);
      if (!match) return row;
      const elsewhere =
        match.hostelId && match.hostelId !== hostelId
          ? (match.hostelName ?? "another hostel")
          : null;
      return {
        ...row,
        dbRoll: match.rollNumber,
        status: elsewhere ? ("move" as const) : ("update" as const),
        message: elsewhere ? `Moves from ${elsewhere}` : undefined,
      };
    }
  );
  return plan;
}

/** Validates a spreadsheet against the database without writing anything. */
const previewResidentImportServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: [string, ResidentImportRow[]]) => args)
  .handler(
    async ({
      data: [slug, rows],
    }): Promise<ActionResult<ResidentImportRowResult[]>> => {
      return runAction("Couldn't check the file", async () => {
        const access = await authorizeHostelManager(slug);
        if (!access.ok) throw new UserFacingError(access.error);
        if (!Array.isArray(rows) || rows.length === 0 || rows.length > 2000) {
          throw new UserFacingError(ROW_LIMIT_MESSAGE);
        }
        const plan = await planResidentImport(access.hostel._id, rows);
        return plan.map(({ dbRoll, ...row }) => row);
      });
    }
  );

export const previewResidentImport = async (
  slug: string,
  rows: ResidentImportRow[]
) => {
  const result = await previewResidentImportServerFn({ data: [slug, rows] });
  return result;
};

const importResidentsServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: [string, ResidentImportRow[]]) => args)
  .handler(
    async ({
      data: [slug, rows],
    }): Promise<
      ActionResult<{ written: number; failed: ResidentImportRowResult[] }>
    > => {
      return runAction("Import failed. Nothing was saved.", async () => {
        const access = await authorizeHostelManager(slug);
        if (!access.ok) throw new UserFacingError(access.error);
        if (!Array.isArray(rows) || rows.length === 0 || rows.length > 2000) {
          throw new UserFacingError(ROW_LIMIT_MESSAGE);
        }
        const { hostel } = access;
        const gender: HostelStudentRow["gender"] =
          hostel.gender === "male" || hostel.gender === "female"
            ? hostel.gender
            : "not_specified";

        const plan = await planResidentImport(hostel._id, rows);
        const writable = plan.filter((r) =>
          ["new", "update", "move"].includes(r.status)
        );
        const failed = plan.filter((r) => !writable.includes(r));

        const inserts = writable.filter((r) => r.status === "new");
        const updates = writable.filter((r) => r.status !== "new");
        let written = writable.length;

        await db.transaction(async (tx) => {
          if (inserts.length) {
            // Any unique clash (email or roll number) skips that row instead of failing the batch.
            const saved = await tx
              .insert(hostelStudents)
              .values(
                inserts.map((row) => ({
                  rollNumber: row.rollNo,
                  name: row.name,
                  email: `${row.rollNo}@${orgConfig.domain}`,
                  hostelId: hostel._id,
                  gender,
                  roomNumber: "UNKNOWN",
                  position: "none",
                  cgpi: row.cgpi ?? 0,
                }))
              )
              .onConflictDoNothing()
              .returning({ rollNumber: hostelStudents.rollNumber });
            const savedRolls = new Set(saved.map((s) => s.rollNumber));
            for (const row of inserts) {
              if (savedRolls.has(row.rollNo)) continue;
              written -= 1;
              failed.push({
                ...row,
                status: "invalid",
                message:
                  "Another record already uses this email or roll number",
              });
            }
          }
          if (updates.length) {
            const values = sql.join(
              updates.map((row) => sql`(${row.dbRoll}, ${row.cgpi ?? 0})`),
              sql`, `
            );
            // A guest hostel says nothing about gender, so it must not wipe a known one.
            const setGender =
              gender !== "not_specified" ? sql`, gender = ${gender}` : sql``;
            await tx.execute(sql`
              update ${hostelStudents}
              set hostel_id = ${hostel._id}, cgpi = v.cgpi::real, updated_at = now()${setGender}
              from (values ${values}) as v(roll, cgpi)
              where ${hostelStudents.rollNumber} = v.roll`);
          }

          if (gender !== "not_specified" && written > 0) {
            await tx
              .update(results)
              .set({ gender })
              .where(
                and(
                  inArray(
                    results.rollNo,
                    writable.map((r) => r.rollNo)
                  ),
                  eq(results.gender, "not_specified")
                )
              );
          }
        });

        return {
          written,
          failed: failed
            .map(({ dbRoll, ...row }) => row)
            .sort((a, b) => a.row - b.row),
        };
      });
    }
  );

export const importResidents = async (
  slug: string,
  rows: ResidentImportRow[]
) => {
  const result = await importResidentsServerFn({ data: [slug, rows] });
  await invalidateRouter();
  return result;
};
