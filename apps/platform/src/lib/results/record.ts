import type { ResultRow } from "~/db/schema";

export interface Course {
  name: string;
  code: string;
  cgpi: number;
  grade: string;
  credits: number;
  sub_points: number;
}

export interface Rank {
  college: number;
  batch: number;
  branch: number;
  class: number;
}

export interface Semester {
  sgpi: number;
  cgpi: number;
  courses: Course[];
  semester: string;
  sgpi_total: number;
  cgpi_total: number;
}

/** The result shape the UI was built on (Mongo document): `_id` and a nested `rank`. */
export interface ResultTypeWithId {
  _id: string;
  name: string;
  rollNo: string;
  branch: string;
  batch: number;
  programme: string;
  semesters: Semester[];
  rank: Rank;
  gender?: "male" | "female" | "not_specified";
  createdAt?: Date;
  updatedAt?: Date;
}

export function toRank(
  row: Pick<ResultRow, "rankCollege" | "rankBatch" | "rankBranch" | "rankClass">
): Rank {
  return {
    college: row.rankCollege,
    batch: row.rankBatch,
    branch: row.rankBranch,
    class: row.rankClass,
  };
}

export function toResultRecord(row: ResultRow): ResultTypeWithId {
  return {
    _id: row.id,
    name: row.name,
    rollNo: row.rollNo,
    branch: row.branch,
    batch: row.batch,
    programme: row.programme,
    semesters: row.semesters as Semester[],
    rank: toRank(row),
    gender: row.gender,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
