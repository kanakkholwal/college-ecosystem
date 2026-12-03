import { createServerFn } from "@tanstack/react-start";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { and, count, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { getSession } from "~/auth/server";
import { db } from "~/db/connect";
import {
  booksAndReferences,
  chapters,
  courses,
  previousPapers,
} from "~/db/schema";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";

type CourseSelect = InferSelectModel<typeof courses>;

type BookReferenceSelect = InferSelectModel<typeof booksAndReferences>;
type BookReferenceInsert = InferInsertModel<typeof booksAndReferences>;

type PreviousPaperSelect = InferSelectModel<typeof previousPapers>;
type PreviousPaperInsert = InferInsertModel<typeof previousPapers>;

type ChapterSelect = InferSelectModel<typeof chapters>;

// These links render as hrefs on the public syllabus; block javascript: and data: URLs.
const publicLink = z
  .string()
  .trim()
  .url()
  .refine((v) => /^https?:\/\//i.test(v), "Only http(s) links are allowed");

const getCoursesServerFn = createServerFn({ method: "POST" })
  .validator(
    (args: unknown) =>
      args as [string, number, { department?: string; type?: string }]
  )
  .handler(async ({ data: [query, currentPage, filter] }) => {
    const resultsPerPage = 32;
    const offset = (currentPage - 1) * resultsPerPage;

    const filterConditions = [];
    if (filter.department && filter.department !== "all") {
      filterConditions.push(eq(courses.department, filter.department));
    }
    if (filter.type && filter.type !== "all") {
      filterConditions.push(eq(courses.type, filter.type));
    }

    // Escape LIKE wildcards so searching "_" or "%" matches literally.
    const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
    const queryConditions = or(
      ilike(courses.code, pattern),
      ilike(courses.name, pattern)
    );

    const whereClause = filterConditions.length
      ? and(queryConditions, ...filterConditions)
      : queryConditions;

    const [courseList, totalCourses, departments, types] = await Promise.all([
      db
        .select()
        .from(courses)
        .where(whereClause)
        .orderBy(courses.code)
        .offset(offset)
        .limit(resultsPerPage),
      db
        .select({ count: count(courses.id) })
        .from(courses)
        .where(whereClause),
      db.selectDistinct({ department: courses.department }).from(courses),
      db.selectDistinct({ type: courses.type }).from(courses),
    ]);

    return {
      courses: courseList as CourseSelect[],
      totalCount: totalCourses[0].count,
      totalPages: Math.ceil(totalCourses[0].count / resultsPerPage),
      departments: departments.map((d) => d.department),
      types: types.map((t) => t.type),
    };
  });

export const getCourses = async (
  query: string,
  currentPage: number,
  filter: { department?: string; type?: string }
) => {
  const result = await getCoursesServerFn({
    data: [query, currentPage, filter],
  });
  return result;
};

const getCourseByCodeServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(
    async ({
      data: [code],
    }): Promise<{
      course: CourseSelect | null;
      booksAndReferences: BookReferenceSelect[];
      previousPapers: PreviousPaperSelect[];
      chapters: ChapterSelect[];
    }> => {
      const [course] = await db
        .select()
        .from(courses)
        .where(eq(courses.code, code))
        .limit(1);

      if (!course) {
        return {
          course: null,
          booksAndReferences: [],
          previousPapers: [],
          chapters: [],
        };
      }

      const [books, papers, courseChapters] = await Promise.all([
        db
          .select()
          .from(booksAndReferences)
          .where(eq(booksAndReferences.courseId, course.id)),
        db
          .select()
          .from(previousPapers)
          .where(eq(previousPapers.courseId, course.id)),
        db.select().from(chapters).where(eq(chapters.courseId, course.id)),
      ]);

      return {
        course: course as CourseSelect,
        booksAndReferences: books as BookReferenceSelect[],
        previousPapers: papers as PreviousPaperSelect[],
        chapters: courseChapters as ChapterSelect[],
      };
    }
  );

export const getCourseByCode = async (code: string) => {
  const result = await getCourseByCodeServerFn({ data: [code] });
  return result;
};

/** Contributions render on the public syllabus, so they need a signed-in author and a real course. */
async function assertContributor(courseId: string) {
  const session = await getSession();
  if (!session?.user) throw new UserFacingError("Sign in to add resources");
  const id = z.string().uuid().safeParse(courseId);
  if (!id.success) throw new UserFacingError("Course not found");
  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.id, id.data))
    .limit(1);
  if (!course) throw new UserFacingError("Course not found");
}

function parsePublicLink(value: unknown) {
  const link = publicLink.safeParse(value);
  if (!link.success) {
    throw new UserFacingError(
      link.error.issues[0]?.message ?? "Enter a valid link"
    );
  }
  return link.data;
}

const updateBooksAndRefPublicServerFn = createServerFn({ method: "POST" })
  .validator(
    (args: unknown) =>
      args as [string, Pick<BookReferenceInsert, "name" | "link" | "type">]
  )
  .handler(
    async ({
      data: [courseId, booksRef],
    }): Promise<ActionResult<BookReferenceSelect[]>> => {
      return runAction("Couldn't add the resource", async () => {
        await assertContributor(courseId);
        const link = parsePublicLink(booksRef.link);
        const name = z.string().trim().min(1).max(200).safeParse(booksRef.name);
        if (!name.success) throw new UserFacingError("Enter a name");
        const updatedBooksRefs = await db
          .insert(booksAndReferences)
          .values([
            {
              courseId,
              name: name.data,
              link,
              type: booksRef.type,
            },
          ])
          .returning();
        return updatedBooksRefs as BookReferenceSelect[];
      });
    }
  );

export const updateBooksAndRefPublic = async (
  courseId: string,
  booksRef: Pick<BookReferenceInsert, "name" | "link" | "type">
) => {
  const result = await updateBooksAndRefPublicServerFn({
    data: [courseId, booksRef],
  });
  return result;
};

const updatePrevPapersPublicServerFn = createServerFn({ method: "POST" })
  .validator(
    (args: unknown) =>
      args as [string, Pick<PreviousPaperInsert, "year" | "exam" | "link">]
  )
  .handler(
    async ({
      data: [courseId, paper],
    }): Promise<ActionResult<PreviousPaperSelect[]>> => {
      return runAction("Couldn't add the paper", async () => {
        await assertContributor(courseId);
        const link = parsePublicLink(paper.link);
        const updatedPapers = await db
          .insert(previousPapers)
          .values([
            {
              courseId,
              year: paper.year,
              exam: paper.exam,
              link,
            },
          ])
          .returning();
        return updatedPapers as PreviousPaperSelect[];
      });
    }
  );

export const updatePrevPapersPublic = async (
  courseId: string,
  paper: Pick<PreviousPaperInsert, "year" | "exam" | "link">
) => {
  const result = await updatePrevPapersPublicServerFn({
    data: [courseId, paper],
  });
  return result;
};
