import HTMLParser from "node-html-parser";
import type { rawResultType } from "../types/result";
import {
  determineBranchChange,
  getResultHeaders,
  getStudentInfoFromRollNo,
} from "./result_utils";
import { ScrapeError, type ScrapeErrorCode } from "./scrape-error";

// The college site sometimes hangs; a stuck fetch would hold a queue consumer until its 15 min limit.
export const FETCH_TIMEOUT_MS = 20_000;

const fetchData = async (
  url: string,
  RollNo: string,
  headers: Record<string, string>
): Promise<string> => {
  const data = `RollNumber=${RollNo}&CSRFToken=${headers.CSRFToken}&RequestVerificationToken=${headers.RequestVerificationToken}&B1=Submit`;

  try {
    const response = await fetch(url, {
      method: "POST",
      body: data,
      headers: {
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9",
        "Accept-Language": "en-IN,en;q=0.9",
        "Cache-Control": "max-age=0",
        "Content-Type": "application/x-www-form-urlencoded",
        "Upgrade-Insecure-Requests": "1",
        Referer: headers.Referer,
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    // The site answers an unknown roll number with a 200 page, so any other status is the site failing.
    if (response.status !== 200) {
      await response.body?.cancel();
      throw new ScrapeError("COLLEGE_SITE_DOWN", `HTTP ${response.status}`);
    }
    return await response.text();
  } catch (error) {
    if (error instanceof ScrapeError) throw error;
    throw new ScrapeError("COLLEGE_SITE_DOWN", String(error));
  }
};
/**
 * Parses the HTML result string fetched from the NITH results page.
 * @param result - The HTML result string fetched from the NITH results page.
 * @param info - Additional information about the student.
 * @returns A promise that resolves to a rawResultType object.
 */

const parseResult = async (
  result: string | null,
  info: {
    rollNo: string;
    url: string;
    branch: string;
    batch: number;
    programme: string;
  }
): Promise<rawResultType> => {
  if (!result?.trim()) throw new ScrapeError("RESULT_NOT_FOUND", "empty page");

  let document: ReturnType<typeof HTMLParser.parse>;
  try {
    document = HTMLParser.parse(result);
  } catch (err) {
    throw new ScrapeError(
      "RESULT_NOT_FOUND",
      `unparseable page: ${String(err)}`
    );
  }

  // basic structural check
  const allTables = Array.from(document.querySelectorAll("table"));
  if (!document.querySelector("#page-wrap") || allTables.length < 2) {
    throw new ScrapeError("RESULT_NOT_FOUND");
  }
  console.log("Result is available");

  const student: rawResultType = {
    name: "",
    rollNo: info.rollNo,
    branch: info.branch,
    batch: info.batch,
    programme: info.programme,
    semesters: [] as rawResultType["semesters"],
    gender: "not_specified",
  };

  // Safe extraction for name (guard table index and selector)
  const secondTable = allTables[1];
  if (secondTable) {
    const nameEl = secondTable.querySelector(
      "td:nth-child(2) > p:nth-child(2)"
    );
    student.name = nameEl?.innerText?.trim() ?? "";
  }

  // Avoid mutating original document if unnecessary
  // document.querySelector(".pagebreak")?.remove();

  // Use table-pairing: skip first two tables (assumed header), ignore last table if it's a footer
  // This yields [subjectTable, resultTable, subjectTable, resultTable, ...]
  const bodyTables = allTables.slice(
    2,
    allTables.length - 1 >= 2 ? allTables.length - 1 : allTables.length
  );
  for (let pairIndex = 0; pairIndex < bodyTables.length; pairIndex += 2) {
    const subjTable = bodyTables[pairIndex];
    const resTable = bodyTables[pairIndex + 1];

    const semIndex = student.semesters.length; // append in order
    // Initialize semester slot defensively
    student.semesters.push({
      semester: `0${semIndex + 1}`.slice(-2),
      sgpi: 0,
      sgpi_total: 0,
      cgpi: 0,
      cgpi_total: 0,
      courses: [],
    });

    const semesterObj = student.semesters[semIndex];

    // Parse courses from subjTable
    if (subjTable) {
      const rows = Array.from(subjTable.querySelectorAll("tr"));
      for (const tr of rows) {
        const tds = Array.from(tr.querySelectorAll("td"));
        // require at least 6 tds (because original code uses nth-child up to 6)
        if (tds.length < 6) continue;
        const name = tds[1]?.innerText?.trim() ?? "";
        const code = tds[2]?.innerText?.trim() ?? "";
        const grade = tds[4]?.innerText?.trim() ?? "";
        // safe numeric parsing
        const subPointsText = tds[5]?.textContent ?? "0";
        const creditsText = tds[3]?.textContent ?? "0";
        const sub_points =
          Number.parseFloat(subPointsText.replace(/[^0-9.-]+/g, "")) || 0;
        const credits =
          Number.parseFloat(creditsText.replace(/[^0-9.-]+/g, "")) || 0;
        const cgpi = credits > 0 ? sub_points / credits : 0;

        semesterObj.courses.push({
          name,
          code,
          grade,
          cgpi,
          credits,
          sub_points,
        });
      }
    }

    // Summary row (sgpi, cgpi totals): parsed once per table, not per td
    if (resTable) {
      const tds = Array.from(resTable.querySelectorAll("td"));
      // Expecting at least 5 tds based on original indexing
      if (tds.length >= 5) {
        // helpers to extract numbers after '=' or the last token
        const extractAfterEqual = (s?: string) => {
          if (!s) return NaN;
          const idx = s.indexOf("=");
          return idx >= 0 ? s.slice(idx + 1).trim() : s.trim();
        };
        const extractLastToken = (s?: string) => {
          if (!s) return NaN;
          const parts = s.trim().split(/\s+/);
          return parts.length ? parts[parts.length - 1] : "";
        };

        const sgpiRaw = extractAfterEqual(tds[1].innerText);
        const sgpiTotalRaw = extractLastToken(tds[2].innerText);
        const cgpiRaw = extractAfterEqual(tds[3].innerText);
        const cgpiTotalRaw = extractLastToken(tds[4].innerText);

        semesterObj.sgpi =
          Number.parseFloat(String(sgpiRaw).replace(/[^0-9.-]+/g, "")) || 0;
        semesterObj.sgpi_total =
          Number.parseFloat(String(sgpiTotalRaw).replace(/[^0-9.-]+/g, "")) ||
          0;
        semesterObj.cgpi =
          Number.parseFloat(String(cgpiRaw).replace(/[^0-9.-]+/g, "")) || 0;
        semesterObj.cgpi_total =
          Number.parseFloat(String(cgpiTotalRaw).replace(/[^0-9.-]+/g, "")) ||
          0;
      }
    }
  }

  // If pairing logic created fewer semesters than result tables or vice-versa, we kept stable behavior:
  // determineBranchChange can still run (existing business logic)
  const [branch_change, department] = determineBranchChange(student);
  if (branch_change && department !== null) {
    student.branch = department;
  }

  console.log("Result parsed");
  return student;
};

export type ScrapeOutcome = {
  message: string;
  data: rawResultType | null;
  error?: string | null;
  /** Set when there is no result; unset with no data means an internal failure. */
  code?: ScrapeErrorCode;
};

/** Appends the Dual Degree semesters; a missing or failing second scheme never fails the main result. */
async function addDualDegreeSemesters(rollNo: string, student: rawResultType) {
  if (student.semesters.length <= 6) return;
  try {
    const dual = await getInfoFromRollNo(rollNo, true);
    const page = await fetchData(dual.url, rollNo, dual.headers);
    const studentDual = await parseResult(page, { rollNo, ...dual });
    for (const semester of studentDual.semesters) {
      student.semesters.push({
        ...semester,
        semester: `${semester.semester}-DD`,
      });
    }
  } catch (err) {
    console.warn(
      "[scrape] dual degree result unavailable",
      rollNo,
      String(err)
    );
  }
}

export async function scrapeResult(rollNo: string): Promise<ScrapeOutcome> {
  try {
    const info = await getInfoFromRollNo(rollNo, false);
    const page = await fetchData(info.url, rollNo, info.headers);
    const student = await parseResult(page, { rollNo, ...info });
    if (info.programme === "Dual Degree") {
      await addDualDegreeSemesters(rollNo, student);
    }
    return {
      message: "Result fetched successfully!",
      data: student,
      error: null,
    };
  } catch (err) {
    if (err instanceof ScrapeError) {
      console.warn("[scrape]", rollNo, err.code, err.detail ?? "");
      return {
        message: err.message,
        data: null,
        error: err.message,
        code: err.code,
      };
    }
    console.error("[scrape] failed", rollNo, err);
    const message = "Scraping failed on a server error.";
    return { message, data: null, error: message };
  }
}

/**
 * Batch, branch, result URL and headers for the roll number.
 * Throws when the roll number or its headers can't be resolved, never returning batch 0.
 */
export async function getInfoFromRollNo(rollNo: string, dualDegree = false) {
  let student: ReturnType<typeof getStudentInfoFromRollNo>;
  try {
    student = getStudentInfoFromRollNo(rollNo);
  } catch (err) {
    throw new ScrapeError("INVALID_ROLL", String(err));
  }
  const { batch, branch, programme } = student;
  // A new batch needs no code change: its scheme's form is fetched and stored on first use, and
  // until the site publishes that scheme the roll reads as "no result" rather than "site down".
  const headersResponse = await getResultHeaders(rollNo, !dualDegree);
  if (headersResponse.notPublished) {
    throw new ScrapeError(
      "RESULT_NOT_FOUND",
      `results not published for batch ${batch}`
    );
  }
  if (headersResponse.siteDown) {
    throw new ScrapeError(
      "COLLEGE_SITE_DOWN",
      headersResponse.error ?? "header page"
    );
  }
  if (headersResponse.error || !headersResponse.headers) {
    throw new Error(headersResponse.error ?? "Failed to fetch headers");
  }
  const headers = headersResponse.headers;
  return {
    batch,
    branch,
    url: headers.url,
    headers: {
      Referer: headers.Referer,
      CSRFToken: headers.CSRFToken,
      RequestVerificationToken: headers.RequestVerificationToken,
    },
    programme,
  };
}
