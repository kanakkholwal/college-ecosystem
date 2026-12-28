import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getRequest } from "@tanstack/react-start/server";
import { createServerFn } from "@tanstack/react-start";
import { cache } from "react";
import { auth } from "~/auth";
import { ROLES_ENUMS } from "~/constants";
import { db } from "~/db/connect";
import {
  personalAttendance,
  personalAttendanceRecords,
} from "~/db/schema/attendance_record";
import { outpasses, timetables } from "~/db/schema";
import { getStudentInfo } from "~/lib/student/actions";
import type { RawTimeSlot } from "~/constants/common.time-table";
import { getResultByRollNo } from "./common.result";
import { getHostelForStudent } from "./hostel.core";
import { getUserPlatformActivities } from "./user.core";

const getStudentSession = cache(async () => {
  const session = await auth.api.getSession({ headers: getRequest().headers });
  const user = session?.user;
  if (
    !user ||
    (!user.other_roles?.includes(ROLES_ENUMS.STUDENT) &&
      user.role !== ROLES_ENUMS.ADMIN)
  ) {
    throw new Error("Unauthorized");
  }
  return user;
});

export type StudentAcademics = {
  rollNo: string;
  branch: string;
  programme: string;
  currentSemester: number;
  semesters: { semester: string; sgpi: number; cgpi: number }[];
  latestCourses: number;
  rank: { class: number; branch: number; batch: number; college: number };
  timetable: {
    href: string;
    sectionName: string;
    schedule: { timeSlots: RawTimeSlot[] }[];
  } | null;
} | null;

const getStudentAcademicsServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<StudentAcademics> => {
    const user = await getStudentSession();
    const [result, info] = await Promise.all([
      getResultByRollNo(user.username),
      getStudentInfo(user.username).catch(() => null),
    ]);
    if (!result || !info) return null;

    let timetable: NonNullable<StudentAcademics>["timetable"] = null;
    if (info.departmentCode && info.currentYear > 0) {
      const [doc] = await db
        .select({
          sectionName: timetables.sectionName,
          schedule: timetables.schedule,
        })
        .from(timetables)
        .where(
          and(
            eq(timetables.departmentCode, info.departmentCode),
            eq(timetables.year, info.currentYear),
            eq(timetables.semester, info.currentSemester)
          )
        )
        .limit(1);
      if (doc) {
        timetable = {
          href: `/schedules/${info.departmentCode}/${info.currentYear}/${info.currentSemester}`,
          sectionName: doc.sectionName,
          schedule: doc.schedule.map((day) => ({
            timeSlots: day.timeSlots as RawTimeSlot[],
          })),
        };
      }
    }

    const latest = result.semesters.at(-1);
    return {
      rollNo: result.rollNo,
      branch: result.branch,
      programme: result.programme,
      currentSemester: info.currentSemester,
      semesters: result.semesters.map((s) => ({
        semester: s.semester,
        sgpi: s.sgpi,
        cgpi: s.cgpi,
      })),
      latestCourses: latest?.courses?.length ?? 0,
      rank: {
        class: result.rank?.class ?? 0,
        branch: result.rank?.branch ?? 0,
        batch: result.rank?.batch ?? 0,
        college: result.rank?.college ?? 0,
      },
      timetable,
    };
  }
);

export const getStudentAcademics = async () => {
  const result = await getStudentAcademicsServerFn();
  return result;
};

export type StudentAttendance = {
  subjects: {
    id: string;
    name: string;
    code: string;
    present: number;
    total: number;
  }[];
  present: number;
  total: number;
};

const getStudentAttendanceServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<StudentAttendance> => {
    const user = await getStudentSession();
    const records = personalAttendanceRecords;
    const rows = await db
      .select({
        id: personalAttendance.id,
        name: personalAttendance.subjectName,
        code: personalAttendance.subjectCode,
        total: sql<number>`COUNT(${records.id})::int`,
        present: sql<number>`(COUNT(${records.id}) FILTER (WHERE ${records.isPresent}))::int`,
      })
      .from(personalAttendance)
      .leftJoin(records, eq(records.recordId, personalAttendance.id))
      .where(eq(personalAttendance.userId, user.id))
      .groupBy(personalAttendance.id);

    return {
      subjects: rows,
      present: rows.reduce((acc, r) => acc + r.present, 0),
      total: rows.reduce((acc, r) => acc + r.total, 0),
    };
  }
);

export const getStudentAttendance = async () => {
  const result = await getStudentAttendanceServerFn();
  return result;
};

export type StudentHostel = {
  hostelName: string;
  roomNumber: string;
  banned: boolean;
  bannedTill: string | null;
  pendingOutpasses: number;
  activeOutpasses: number;
  latestOutpass: {
    id: string;
    status: string;
    reason: string;
    expectedOutTime: string;
  } | null;
} | null;

const getStudentHostelServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<StudentHostel> => {
    await getStudentSession();
    const { hostel, hosteler } = await getHostelForStudent();
    if (!hostel || !hosteler) return null;

    // Counted by the hosteler id; the old roll-number history scanned the 10 newest passes campus-wide.
    const mine = eq(outpasses.studentId, hosteler._id);
    const [pending, active, [latest]] = await Promise.all([
      db.$count(outpasses, and(mine, eq(outpasses.status, "pending"))),
      db.$count(
        outpasses,
        and(mine, inArray(outpasses.status, ["approved", "in_use"]))
      ),
      db
        .select({
          _id: outpasses.id,
          status: outpasses.status,
          reason: outpasses.reason,
          expectedOutTime: outpasses.expectedOutTime,
        })
        .from(outpasses)
        .where(mine)
        .orderBy(desc(outpasses.createdAt))
        .limit(1),
    ]);

    return {
      hostelName: hostel.name,
      roomNumber: hosteler.roomNumber,
      banned: Boolean(hosteler.banned),
      bannedTill: hosteler.bannedTill
        ? new Date(hosteler.bannedTill).toISOString()
        : null,
      pendingOutpasses: pending,
      activeOutpasses: active,
      latestOutpass: latest
        ? {
            id: latest._id,
            status: latest.status,
            reason: latest.reason,
            expectedOutTime: latest.expectedOutTime.toISOString(),
          }
        : null,
    };
  }
);

export const getStudentHostel = async () => {
  const result = await getStudentHostelServerFn();
  return result;
};

const getStudentActivityServerFn = createServerFn({ method: "POST" }).handler(
  async () => {
    const user = await getStudentSession();
    return getUserPlatformActivities(user.id, user.username);
  }
);

export const getStudentActivity = async () => {
  const result = await getStudentActivityServerFn();
  return result;
};
