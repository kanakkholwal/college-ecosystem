import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";
import { db } from "~/db/connect";
import { results } from "~/db/schema";
import { toRank } from "~/lib/results/record";

import type { studentInfoType } from "src/types/student";

import { getDepartmentCode } from "~/constants/core.departments";

const getStudentInfoServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [rollNo] }): Promise<studentInfoType> => {
    const [result] = await db
      .select({
        rollNo: results.rollNo,
        name: results.name,
        branch: results.branch,
        batch: results.batch,
        programme: results.programme,
        semesterCount: results.semesterCount,
        rankCollege: results.rankCollege,
        rankBatch: results.rankBatch,
        rankBranch: results.rankBranch,
        rankClass: results.rankClass,
      })
      .from(results)
      .where(eq(results.rollNo, rollNo))
      .limit(1);

    if (!result) {
      return Promise.reject("Student not found");
    }

    return Promise.resolve({
      currentSemester: result.semesterCount + 1,
      currentYear: getYear(result.semesterCount, result.programme),
      branch: result.branch,
      batch: result.batch,
      programme: result.programme,
      rollNo: result.rollNo,
      name: result.name,
      rank: toRank(result),
      departmentCode: getDepartmentCode(result.branch),
      roles: ["student"],
    });
  });

export const getStudentInfo = async (rollNo: string) => {
  const result = await getStudentInfoServerFn({ data: [rollNo] });
  return result;
};

function getYear(semesterCount: number, programme: string): number {
  switch (semesterCount) {
    case 0:
    case 1:
      return 1;
    case 2:
    case 3:
      return 2;
    case 4:
    case 5:
      return 3;
    case 6:
    case 7:
      return 4;
    case 8:
      return programme === "B.Tech" ? -1 : 5;
    case 9:
      return 5;
    case 10:
      return 6;
    default:
      return -1;
  }
}
