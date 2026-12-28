import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import { parse } from "node-html-parser";
import { z } from "zod";
import { DEPARTMENTS_LIST } from "~/constants/core.departments";
import { db } from "~/db/connect";
import { faculties } from "~/db/schema";

export type FacultyType = {
  _id: string;
  name: string;
  email: string;
  department: string;
};

type ScrapedFaculty = Omit<FacultyType, "_id">;
type DepartmentPage = (typeof DEPARTMENTS_LIST)[number];

const emailSchema = z.string().email();

/** Null means the page loaded but had no faculty table, so its stored faculty are kept. */
async function scrapeDepartment(
  department: DepartmentPage
): Promise<ScrapedFaculty[] | null> {
  const response = await fetch(department.page);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const section = parse(await response.text()).querySelector(
    ".departmentTab#138"
  );
  if (!section) {
    console.error("Invalid department page", department.page);
    return null;
  }
  const list: ScrapedFaculty[] = [];
  for (const row of section.querySelectorAll("tr")) {
    const tds = row.querySelectorAll("td:not([class])");
    if (tds.length < 5) continue;
    const name = tds[1].innerText.trim();
    const email = tds[3].innerText.trim();
    if (!name || !email || email === "Email") continue;
    if (!emailSchema.safeParse(email).success) continue;
    list.push({ name, email, department: department.name });
  }
  return list;
}

export async function findFacultyByEmail(
  email: string
): Promise<FacultyType | null> {
  const [row] = await db
    .select()
    .from(faculties)
    .where(eq(faculties.email, email))
    .limit(1);
  return row
    ? {
        _id: row.id,
        name: row.name,
        email: row.email,
        department: row.department,
      }
    : null;
}

/**
 * Scrapes every department page and upserts by email. Only departments whose page scraped
 * cleanly drop faculty that are no longer listed; failed pages keep their stored rows.
 */
export async function refreshFacultyList() {
  const byEmail = new Map<string, ScrapedFaculty>();
  const scrapedDepartments: string[] = [];
  const failedDepartments: string[] = [];
  const pages = await Promise.allSettled(
    DEPARTMENTS_LIST.map(scrapeDepartment)
  );
  pages.forEach((page, index) => {
    const department = DEPARTMENTS_LIST[index].name;
    if (page.status === "rejected" || page.value === null) {
      failedDepartments.push(department);
      return;
    }
    scrapedDepartments.push(department);
    // Email is unique; faculty listed under two departments keep the first.
    for (const faculty of page.value) {
      if (!byEmail.has(faculty.email)) byEmail.set(faculty.email, faculty);
    }
  });

  const list = [...byEmail.values()];
  if (list.length === 0) {
    return { list, failedDepartments, written: false };
  }
  await db.transaction(async (tx) => {
    await tx
      .insert(faculties)
      .values(list)
      .onConflictDoUpdate({
        target: faculties.email,
        set: {
          name: sql`excluded.name`,
          department: sql`excluded.department`,
        },
      });
    if (scrapedDepartments.length > 0) {
      await tx.delete(faculties).where(
        and(
          inArray(faculties.department, scrapedDepartments),
          notInArray(
            faculties.email,
            list.map((f) => f.email)
          )
        )
      );
    }
  });
  return { list, failedDepartments, written: true };
}
