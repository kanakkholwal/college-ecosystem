import { asc, eq, type SQL, sql } from "drizzle-orm";
import HTMLParser from "node-html-parser";
import {
  getDepartmentCoursePrefix,
  getDepartmentName,
  isValidRollNumber,
} from "../constants/departments";
import {
  getProgrammeByIdentifier,
  LIST_TYPE,
  type listType,
} from "../constants/result_scraping";
import { db } from "../db";
import {
  type HeaderSchemeRow,
  results,
  scrapeHeaderSchemes,
  semesterArraySchema,
} from "../db/schema";
import type { rawResultType } from "../types/result";
import { FETCH_TIMEOUT_MS, scrapeResult } from "./scrape";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Determines the department based on the roll number.
 * @param RollNo - The roll number of the student.
 * @returns The department name as a string.
 */
// Names come from DEPARTMENTS_LIST so stored branches match branch-change detection and ranking.
export function determineDepartment(RollNo: string) {
  const lowerRollNo = RollNo.toLowerCase();
  switch (true) {
    case lowerRollNo.includes("bar"):
      return getDepartmentName("arc");
    case lowerRollNo.includes("bce"):
      return getDepartmentName("ce");
    case lowerRollNo.includes("bme"):
      return getDepartmentName("me");
    case lowerRollNo.includes("bms"):
      return getDepartmentName("mse");
    case lowerRollNo.includes("bma"):
      return getDepartmentName("mnc");
    case lowerRollNo.includes("bph"):
      return getDepartmentName("phy");
    case lowerRollNo.includes("bee"):
      return getDepartmentName("ee");
    case lowerRollNo.includes("bec") || lowerRollNo.includes("dec"):
      return getDepartmentName("ece");
    case lowerRollNo.includes("bcs") || lowerRollNo.includes("dcs"):
      return getDepartmentName("cse");
    case lowerRollNo.includes("bch"):
      return getDepartmentName("che");
    // case (lowerRollNo.includes("bhs")):
    //     return "Humanities and Social Sciences"
    default:
      throw Error("No Similar branch");
  }
}
/**
 *
 * @param rollNo - The roll number of the student.
 * @returns The programme name as a string.
 */
export function determineProgramme(rollNo: string): string {
  const programmeCode = rollNo.toLowerCase().substring(2, 5);

  return getProgrammeByIdentifier(programmeCode, false).name;
}

/** Batch, branch and programme from the roll number alone. Throws if it can't be resolved. */
export function getStudentInfoFromRollNo(rollNo: string) {
  const batchCode = Number.parseInt(rollNo.substring(0, 2), 10);
  // TODO: validate roll no format more strictly AFTER 2030 is introduced
  if (Number.isNaN(batchCode) || batchCode < 20) {
    throw new Error("Invalid Roll No");
  }
  return {
    batch: 2000 + batchCode,
    branch: determineDepartment(rollNo),
    programme: determineProgramme(rollNo),
  };
}
/**
 * Determines if a student has changed their branch based on their results.
 * @param result - The raw result data of the student.
 * @returns A tuple containing a boolean indicating if the branch has changed and the new department name if applicable.
 */

export function determineBranchChange(
  result: rawResultType
): [boolean, string | null] {
  if (result.semesters.length <= 2) {
    return [false, null];
  }

  const semesters = result.semesters.slice(2);
  const course_codes = semesters.flatMap((semester) =>
    semester.courses.map((course) => course.code)
  );
  // get the unique course codes
  const unique_course_codes = [...new Set(course_codes)];
  //  get the unique courses with prefix
  const unique_courses_prefix = unique_course_codes.map(
    (course_code: string) => course_code.toUpperCase().split("-")[0]
  );
  // count the number of courses with the same prefix using hashmap
  const course_count = unique_courses_prefix.reduce(
    (acc, course) => {
      acc[course] = (acc[course] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
  //  get the highest count of the courses
  const max_courses = Math.max(...Object.values(course_count));
  // get the course prefix with the highest count
  const course_prefix = Object.keys(course_count).find(
    (course) => course_count[course] === max_courses
  );
  const department = getDepartmentCoursePrefix(course_prefix || "");
  if (
    !(department.trim() === "") &&
    department !== "other" &&
    department !== result.branch
  ) {
    return [true, department];
  }
  return [false, null];
}

export type headerMap = {
  url: string;
  scheme: string;
  Referer: string;
  CSRFToken: string;
  RequestVerificationToken: string;
  available: boolean;
};

const toHeaderMap = (row: HeaderSchemeRow): headerMap => ({
  url: row.url,
  scheme: row.scheme,
  Referer: row.referer,
  CSRFToken: row.csrfToken,
  RequestVerificationToken: row.requestVerificationToken,
  available: row.available,
});

async function findHeaderScheme(scheme: string) {
  const [row] = await db
    .select()
    .from(scrapeHeaderSchemes)
    .where(eq(scrapeHeaderSchemes.scheme, scheme))
    .limit(1);
  return row ? toHeaderMap(row) : null;
}

const localCache = new Map<string, headerMap>();
// Concurrent rows of one scheme share a single fetch, so the scheme is scraped and saved once.
const inFlightHeaders = new Map<string, Promise<headerMap>>();

/** The results site failed while serving its form (unreachable, bad status, no tokens). */
class HeaderError extends Error {}

/** The site is up but has no folder for this scheme yet: a new batch before its first results. */
class SchemeNotPublishedError extends Error {}

// Remembers unpublished schemes per isolate, so a bulk run before results are out does not fetch
// the missing form page once per roll number.
const UNPUBLISHED_TTL_MS = 10 * 60_000;
const unpublished = new Map<string, number>();

async function loadHeaders(scheme: string): Promise<headerMap> {
  const existingHeader = await findHeaderScheme(scheme);
  if (existingHeader) return existingHeader;
  if ((unpublished.get(scheme) ?? 0) > Date.now()) {
    throw new SchemeNotPublishedError(scheme);
  }

  const header = {
    url: `http://results.nith.ac.in/${scheme}/studentresult/result.asp`,
    scheme,
    Referer: `http://results.nith.ac.in/${scheme}/studentresult/index.asp`,
    CSRFToken: "",
    RequestVerificationToken: "",
  };
  const response = await fetch(header.Referer, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  }).catch((err: unknown) => {
    throw new HeaderError(`The results site is unreachable: ${String(err)}`);
  });
  if (response.status === 404) {
    await response.body?.cancel();
    unpublished.set(scheme, Date.now() + UNPUBLISHED_TTL_MS);
    throw new SchemeNotPublishedError(scheme);
  }
  if (!response.ok) {
    throw new HeaderError(`The results site answered HTTP ${response.status}`);
  }
  const document = HTMLParser.parse(await response.text());
  header.CSRFToken =
    document.querySelector('input[name="CSRFToken"]')?.getAttribute("value") ||
    "";
  header.RequestVerificationToken =
    document
      .querySelector('input[name="RequestVerificationToken"]')
      ?.getAttribute("value") || "";
  if (!header.CSRFToken || !header.RequestVerificationToken) {
    throw new HeaderError("Failed to fetch CSRF tokens");
  }
  // Another process may have saved this scheme meanwhile; scheme is unique, so keep its row.
  await db
    .insert(scrapeHeaderSchemes)
    .values({
      scheme,
      url: header.url,
      referer: header.Referer,
      csrfToken: header.CSRFToken,
      requestVerificationToken: header.RequestVerificationToken,
    })
    .onConflictDoNothing({ target: scrapeHeaderSchemes.scheme });
  const headers = await findHeaderScheme(scheme);
  if (!headers) throw new Error(`Header scheme ${scheme} was not saved`);
  localCache.set(scheme, headers);
  return headers;
}

/**
 *
 * @param rollNo - The roll number of the student.
 * @param defaultBTech - Whether to default to B.Tech if the programme is not found.
 * @returns A promise that resolves to an object containing the headers and any error message.
 */
export async function getResultHeaders(
  rollNo: string,
  defaultBTech = true
): Promise<{
  headers: headerMap | null;
  error: string | null;
  /** True when the college site, not the database, failed. */
  siteDown?: boolean;
  /** True when the site has no results folder for this batch yet. */
  notPublished?: boolean;
}> {
  if (!isValidRollNumber(rollNo)) {
    return {
      headers: null,
      error: "Invalid Roll No",
    };
  }
  const batchCode = Number.parseInt(rollNo.substring(0, 2), 10);
  const programmeCode = rollNo.toLowerCase().substring(2, 5);
  const programme = getProgrammeByIdentifier(programmeCode, defaultBTech);
  const scheme = programme.scheme + batchCode;

  const cached = localCache.get(scheme);
  if (cached) return { headers: cached, error: null };

  let request = inFlightHeaders.get(scheme);
  if (!request) {
    request = loadHeaders(scheme).finally(() => inFlightHeaders.delete(scheme));
    inFlightHeaders.set(scheme, request);
  }
  try {
    return { headers: await request, error: null };
  } catch (error) {
    console.error("Error fetching headers:", error);
    return {
      headers: null,
      error:
        error instanceof HeaderError
          ? error.message
          : "Failed to fetch headers",
      siteDown: error instanceof HeaderError,
      notPublished: error instanceof SchemeNotPublishedError,
    };
  }
}

/**
 * Scrapes the result for a given roll number.
 * @param rollNo - The roll number of the student.
 * @returns A promise that resolves to an object containing the scraped data or an error message.
 */
export async function scrapeAndSaveResult(rollNo: string) {
  try {
    const result = await scrapeResult(rollNo);
    await sleep(500);
    //  check if scraping was failed
    if (result.error || result.data === null) {
      return {
        rollNo,
        success: false,
        error: result.error || "Scraping failed",
        code: result.code,
      };
    }
    await saveScrapedResult(result.data);
    return { rollNo, success: true, error: null, code: undefined };
  } catch (e) {
    if (e instanceof Error) {
      console.error(e.message);
    }
    return {
      rollNo,
      success: false,
      error: e instanceof Error ? e.message : "Unknown error",
      code: undefined,
    };
  }
}

/** New records get every scraped field; existing ones only fresh semesters. Never writes generated columns. */
export async function saveScrapedResult(data: rawResultType) {
  const semesters = semesterArraySchema.parse(data.semesters);
  await db
    .insert(results)
    .values({
      rollNo: data.rollNo,
      name: data.name,
      branch: data.branch,
      batch: data.batch,
      programme: data.programme,
      gender: data.gender ?? "not_specified",
      semesters,
    })
    .onConflictDoUpdate({
      target: results.rollNo,
      set: { semesters, updatedAt: new Date() },
    });
}

async function rollNosWhere(where: SQL | undefined, byUpdatedAt = false) {
  const rows = await db
    .select({ rollNo: results.rollNo })
    .from(results)
    .where(where)
    .orderBy(
      byUpdatedAt ? asc(results.updatedAt) : sql`${results.id} collate "C"`
    );
  return new Set(rows.map((r) => r.rollNo));
}

const latestBatch = sql`(select max(batch) from results)`;
// The academic year turns over in July: Dec 2026 and Mar 2027 are both in 2026.
const CURRENT_ACADEMIC_YEAR = sql`extract(year from now() - interval '6 months')::int`;

// Terms whose exams have happened since the batch joined in July. Counted from Nov (odd) and Apr
// (even), earlier than results land, so it can only over-scrape, never skip a fresh result.
const MONTHS_SINCE_JOINING = sql`(extract(year from age(now(), make_date(${results.batch}, 7, 1))) * 12
  + extract(month from age(now(), make_date(${results.batch}, 7, 1))))::int`;
const TERMS_DONE = sql`(2 * (${MONTHS_SINCE_JOINING} / 12) + case
  when ${MONTHS_SINCE_JOINING} % 12 >= 9 then 2 when ${MONTHS_SINCE_JOINING} % 12 >= 4 then 1 else 0 end)`;

/** Most semester entries a record can hold by now; one already at it is up to date. */
const MAX_POSSIBLE_ENTRIES = sql`(case ${results.programme}
  when 'B.Tech' then least(8, ${TERMS_DONE})
  when 'B.Arch' then least(10, ${TERMS_DONE})
  when 'Dual Degree' then (case
    when least(10, ${TERMS_DONE}) <= 6 then least(10, ${TERMS_DONE})
    when least(10, ${TERMS_DONE}) <= 8 then 6 + 2 * (least(10, ${TERMS_DONE}) - 6)
    else 10 + (least(10, ${TERMS_DONE}) - 8) end)
  else 0 end)`;

function extractPrefixSuffix(rollNo: string): {
  prefix: string;
  number: number;
} {
  const match = rollNo.match(/^(\D+)(\d+)$/) || rollNo.match(/^(\d+\D+)(\d+)$/);
  if (!match) throw new Error(`Invalid rollNo format: ${rollNo}`);
  return { prefix: match[1], number: Number.parseInt(match[2], 10) };
}

function generateRollNos(prefix: string, start: number, end: number): string[] {
  const rollNos = [];
  for (let i = start; i <= end; i++) {
    rollNos.push(`${prefix}${i.toString().padStart(3, "0")}`);
  }
  return rollNos;
}

export async function getListOfRollNos(
  list_type: listType
): Promise<Set<string>> {
  switch (list_type) {
    case LIST_TYPE.BACKLOG:
      return rollNosWhere(sql`${results.hasBacklog}`, true);

    // Students still inside their programme's normal length. Graduates and dropouts with gaps are
    // skipped for good; extended students with backlogs come back through has_backlog instead.
    // Dual Degree stores 12 entries for 10 semesters: B.Tech 07-08 and DD 01-02 are the same terms.
    // Records already holding every semester that can exist by now are skipped (re-runs, freshers).
    case LIST_TYPE.NEW_SEMESTER:
      return rollNosWhere(
        sql`${results.semesterCount} < case ${results.programme}
            when 'B.Tech' then 8 when 'B.Arch' then 10 when 'Dual Degree' then 12 else 0 end
          and ${results.batch} + case ${results.programme}
            when 'B.Tech' then 4 when 'B.Arch' then 5 when 'Dual Degree' then 5 else 0 end
            > ${CURRENT_ACADEMIC_YEAR}
          and ${results.semesterCount} < ${MAX_POSSIBLE_ENTRIES}`
      );

    case LIST_TYPE.DUAL_DEGREE:
      return rollNosWhere(
        sql`${results.programme} = 'Dual Degree' and ${results.semesterCount} > 6`
      );

    case LIST_TYPE.NEW_BATCH: {
      // Mongo sorted roll numbers by binary string order, hence collate "C".
      const groups = await db
        .select({
          minRollNo: sql<string>`min(${results.rollNo} collate "C")`,
          maxRollNo: sql<string>`max(${results.rollNo} collate "C")`,
        })
        .from(results)
        .where(sql`${results.batch} = ${latestBatch}`)
        .groupBy(results.programme, results.branch);

      const rollNoSet = new Set<string>();
      for (const { minRollNo, maxRollNo } of groups) {
        const { prefix, number: startNum } = extractPrefixSuffix(minRollNo);
        const { number: endNum } = extractPrefixSuffix(maxRollNo);
        // next batch rollNos
        const nextPrefix = prefix.replace(/^(\d{2})/, (y) =>
          String(Number(y) + 1).padStart(2, "0")
        );
        for (const r of generateRollNos(nextPrefix, startNum, endNum)) {
          rollNoSet.add(r);
        }
      }
      return rollNoSet;
    }

    case LIST_TYPE.FRESHERS:
      return rollNosWhere(
        sql`${results.batch} = ${latestBatch} and ${results.semesterCount} <= 1`
      );

    case LIST_TYPE.ALL:
    case LIST_TYPE.FULL_RESET:
      return rollNosWhere(undefined, true);

    default:
      return new Set<string>();
  }
}
