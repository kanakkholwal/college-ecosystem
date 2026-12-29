import { createFileRoute } from "@tanstack/react-router";
import { desc, eq } from "drizzle-orm";
import { db } from "~/db/connect";
import { articles as articlesTable } from "~/db/schema";
import { appConfig, orgConfig } from "~/project.config";

const APP_URL = appConfig.url;

// The llmstxt.org format: a plain map of the public site for AI assistants and agents.
const TOOLS = [
  ["Results", "/results", "Semester results, SGPI and CGPI by roll number"],
  ["Syllabus", "/syllabus", "Course syllabi, credits and shared past papers"],
  ["Time tables", "/schedules", "Class time tables by department and semester"],
  [
    "Free classrooms",
    "/classroom-availability",
    "Rooms free right now and when they open up",
  ],
  [
    "Academic calendar",
    "/academic-calendar",
    "Exam dates, holidays and semester milestones",
  ],
  [
    "Student benefits",
    "/benefits",
    "Free software, credits and discounts for students",
  ],
] as const;

async function GET() {
  const articles = await db
    .select({
      slug: articlesTable.slug,
      title: articlesTable.title,
      description: articlesTable.description,
    })
    .from(articlesTable)
    .where(eq(articlesTable.status, "published"))
    .orderBy(desc(articlesTable.publishedAt))
    .limit(100)
    .catch((err) => {
      console.error("[llms.txt] articles unavailable", err);
      return [];
    });

  const body = [
    `# ${appConfig.name}`,
    "",
    `> A student-built platform for ${orgConfig.name}: results, syllabus, time tables, free classrooms, notices and student discussion spaces.`,
    "",
    "Public pages need no account. Notices and Spaces are for signed-in students and staff only, so they are not listed here.",
    "",
    "## Campus tools",
    ...TOOLS.map(
      ([name, path, about]) => `- [${name}](${APP_URL}${path}): ${about}`
    ),
    "",
    "## Articles",
    ...articles.map(
      (a) => `- [${a.title}](${APP_URL}/articles/${a.slug}): ${a.description}`
    ),
    "",
    "## About",
    `- [About the platform](${APP_URL}/about)`,
    `- [Contact](${APP_URL}/contact)`,
    `- [Privacy policy](${APP_URL}/privacy-policy)`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

export const Route = createFileRoute("/llms.txt")({
  server: { handlers: { GET: () => GET() } },
});
