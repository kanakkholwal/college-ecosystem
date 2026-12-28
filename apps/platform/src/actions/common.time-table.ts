import { createServerFn } from "@tanstack/react-start";
import { and, asc, eq, ne } from "drizzle-orm";
import { getCurrentSession } from "~/auth/guards";
import { ROLES_ENUMS } from "~/constants";
import {
  type RawTimetableType as RawTimetable,
  rawTimetableSchema,
} from "~/constants/common.time-table";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import { timetableScheduleSchema, timetables } from "~/db/schema";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import { isUniqueViolation } from "~/lib/pg-errors";
import { type TimeTableWithID, toTimetable } from "./content.rows";

export type { TimeTableWithID } from "./content.rows";

const TIMETABLE_EXISTS = "Timetable already exists";
const TIMETABLE_NOT_FOUND = "Timetable not found";

const TIMETABLE_MANAGERS: readonly string[] = [
  ROLES_ENUMS.ADMIN,
  ROLES_ENUMS.MODERATOR,
  ROLES_ENUMS.FACULTY,
  ROLES_ENUMS.CR,
];

async function requireTimetableManager(verb: string) {
  const session = await getCurrentSession();
  if (!session) {
    throw new UserFacingError(
      `You need to be logged in to ${verb} a timetable`
    );
  }
  const allowed =
    TIMETABLE_MANAGERS.includes(session.user.role) ||
    session.user.other_roles.some((role) => TIMETABLE_MANAGERS.includes(role));
  if (!allowed) {
    throw new UserFacingError(
      `You don't have permission to ${verb} a timetable`
    );
  }
  return session;
}

function sectionKey(key: {
  department_code: string;
  year: number;
  semester: number;
  sectionName: string;
}) {
  return and(
    eq(timetables.departmentCode, key.department_code),
    eq(timetables.year, key.year),
    eq(timetables.semester, key.semester),
    eq(timetables.sectionName, key.sectionName)
  );
}

function rethrowDuplicate(err: unknown): never {
  if (isUniqueViolation(err, "timetables_section_idx")) {
    throw new UserFacingError(TIMETABLE_EXISTS);
  }
  throw err;
}

/** Omitting `sectionName` returns the first section of that semester. */
const getTimeTableServerFn = createServerFn({ method: "POST" })
  .validator(
    (args: unknown) => args as [string, number, number, string | undefined]
  )
  .handler(
    async ({
      data: [department_code, year, semester, sectionName],
    }): Promise<TimeTableWithID | null> => {
      try {
        const [timetable] = await db
          .select()
          .from(timetables)
          .where(
            and(
              eq(timetables.departmentCode, department_code),
              eq(timetables.year, year),
              eq(timetables.semester, semester),
              sectionName ? eq(timetables.sectionName, sectionName) : undefined
            )
          )
          .orderBy(asc(timetables.sectionName))
          .limit(1);

        return timetable ? toTimetable(timetable) : null;
      } catch (err) {
        console.error(err);
        throw new Error("Failed to fetch timetable");
      }
    }
  );

export const getTimeTable = async (
  department_code: string,
  year: number,
  semester: number,
  sectionName?: string | undefined
) => {
  const result = await getTimeTableServerFn({
    data: [department_code, year, semester, sectionName],
  });
  return result;
};

const getAllTimeTablesServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<Partial<TimeTableWithID>[]> => {
    try {
      const rows = await db
        .select({
          _id: timetables.id,
          department_code: timetables.departmentCode,
          sectionName: timetables.sectionName,
          year: timetables.year,
          semester: timetables.semester,
          author: timetables.author,
          updatedAt: timetables.updatedAt,
        })
        .from(timetables)
        .orderBy(
          asc(timetables.departmentCode),
          asc(timetables.year),
          asc(timetables.semester),
          asc(timetables.sectionName)
        );

      return rows;
    } catch (err) {
      console.error(err);
      throw new Error("Failed to fetch timetables");
    }
  }
);

export const getAllTimeTables = async () => {
  const result = await getAllTimeTablesServerFn();
  return result;
};

const createTimeTableServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [RawTimetable])
  .handler(async ({ data: [timetableData] }): Promise<ActionResult<string>> => {
    return runAction("Failed to create timetable", async () => {
      const session = await requireTimetableManager("create");
      const parsed = rawTimetableSchema.safeParse(timetableData);
      if (!parsed.success || !parsed.data.sectionName) {
        throw new UserFacingError("Invalid timetable data");
      }
      const { department_code, sectionName, year, semester, schedule } =
        parsed.data;

      const [existingTimetable] = await db
        .select({ id: timetables.id })
        .from(timetables)
        .where(sectionKey({ department_code, sectionName, year, semester }))
        .limit(1);
      if (existingTimetable) throw new UserFacingError(TIMETABLE_EXISTS);

      await db
        .insert(timetables)
        .values({
          departmentCode: department_code,
          sectionName,
          year,
          semester,
          schedule: timetableScheduleSchema.parse(schedule),
          author: session.user.id,
        })
        .catch(rethrowDuplicate);

      return "Timetable created successfully";
    });
  });

export const createTimeTable = async (timetableData: RawTimetable) => {
  const result = await createTimeTableServerFn({ data: [timetableData] });
  return result;
};

const deleteTimeTableServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [timetableId] }): Promise<ActionResult<string>> => {
    return runAction("Failed to delete timetable", async () => {
      await requireTimetableManager("delete");
      if (!isEntityId(timetableId)) {
        throw new UserFacingError(TIMETABLE_NOT_FOUND);
      }

      const deleted = await db
        .delete(timetables)
        .where(eq(timetables.id, timetableId))
        .returning({ id: timetables.id });
      if (deleted.length === 0) throw new UserFacingError(TIMETABLE_NOT_FOUND);

      return "Timetable deleted successfully";
    });
  });

export const deleteTimeTable = async (timetableId: string) => {
  const result = await deleteTimeTableServerFn({ data: [timetableId] });
  return result;
};

const updateTimeTableServerFn = createServerFn({ method: "POST" })
  .validator(
    (args: unknown) => args as [string, RawTimetable | Partial<TimeTableWithID>]
  )
  .handler(
    async ({
      data: [timetableId, timetableData],
    }): Promise<ActionResult<string>> => {
      return runAction("Failed to update timetable", async () => {
        await requireTimetableManager("update");
        const parsed = rawTimetableSchema.safeParse(timetableData);
        if (!parsed.success || !parsed.data.sectionName) {
          throw new UserFacingError(
            parsed.error?.issues[0]?.message ?? "Invalid timetable data"
          );
        }
        const { department_code, sectionName, year, semester, schedule } =
          parsed.data;
        if (!isEntityId(timetableId)) {
          throw new UserFacingError(TIMETABLE_NOT_FOUND);
        }

        // Renaming onto another section's key would leave two rows no link can tell apart.
        const [clash] = await db
          .select({ id: timetables.id })
          .from(timetables)
          .where(
            and(
              ne(timetables.id, timetableId),
              sectionKey({ department_code, sectionName, year, semester })
            )
          )
          .limit(1);
        if (clash) throw new UserFacingError(TIMETABLE_EXISTS);

        // Status is not part of the editor, so the stored value is left alone.
        const updated = await db
          .update(timetables)
          .set({
            departmentCode: department_code,
            sectionName,
            year,
            semester,
            schedule: timetableScheduleSchema.parse(schedule),
          })
          .where(eq(timetables.id, timetableId))
          .returning({ id: timetables.id })
          .catch(rethrowDuplicate);
        if (updated.length === 0) {
          throw new UserFacingError(TIMETABLE_NOT_FOUND);
        }

        return "Timetable updated successfully";
      });
    }
  );

export const updateTimeTable = async (
  timetableId: string,
  timetableData: RawTimetable | Partial<TimeTableWithID>
) => {
  const result = await updateTimeTableServerFn({
    data: [timetableId, timetableData],
  });
  return result;
};
