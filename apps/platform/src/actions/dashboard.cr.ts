import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { and, desc, eq } from "drizzle-orm";
import { getStudentInfo } from "src/lib/student/actions";
import type { studentInfoType } from "src/types/student";
import { auth } from "~/auth";
import { ROLES_ENUMS } from "~/constants";
import { db } from "~/db/connect";
import { timetables as timetablesTable } from "~/db/schema";

export type CrTimetableSummary = {
  _id: string;
  department_code: string;
  sectionName: string;
  year: number;
  semester: number;
  updatedAt: string;
};

const getInfoServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<{
    studentInfo: studentInfoType | null;
    timetables: CrTimetableSummary[];
    stats: {
      totalSchedules: number;
      lastUpdated: string | null;
    };
  }> => {
    const session = await auth.api.getSession({
      headers: getRequest().headers,
    });
    if (!session?.user.other_roles?.includes(ROLES_ENUMS.CR)) {
      throw new Error("Unauthorized");
    }

    // A CR without a result record (new batch) still gets a dashboard, just without class data.
    const studentInfo = await getStudentInfo(session.user.username).catch(
      () => null
    );
    if (!studentInfo) {
      return {
        studentInfo: null,
        timetables: [],
        stats: { totalSchedules: 0, lastUpdated: null },
      };
    }

    // The cards only need metadata; the schedule grid is the heavy part of each row.
    const rows = await db
      .select({
        _id: timetablesTable.id,
        department_code: timetablesTable.departmentCode,
        sectionName: timetablesTable.sectionName,
        year: timetablesTable.year,
        semester: timetablesTable.semester,
        updatedAt: timetablesTable.updatedAt,
      })
      .from(timetablesTable)
      .where(
        and(
          eq(timetablesTable.departmentCode, studentInfo.departmentCode),
          eq(timetablesTable.year, studentInfo.currentYear)
        )
      )
      .orderBy(desc(timetablesTable.updatedAt));

    const plain: CrTimetableSummary[] = rows.map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
    }));
    return {
      studentInfo,
      timetables: plain,
      stats: {
        totalSchedules: plain.length,
        lastUpdated: plain[0]?.updatedAt ?? null,
      },
    };
  }
);

export const getInfo = async () => {
  const result = await getInfoServerFn();
  return result;
};
