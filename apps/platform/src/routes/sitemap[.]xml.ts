import { createFileRoute } from "@tanstack/react-router";
import { desc, eq } from "drizzle-orm";
import { db } from "~/db/connect";
import { articles as articlesTable } from "~/db/schema";
import { appConfig } from "~/project.config";

const APP_URL = appConfig.url;

// Public, indexable pages only; sign-in and signed-in pages stay out.
const staticRoutes = [
  { path: "/" },
  { path: "/results" },
  { path: "/academic-calendar" },
  { path: "/classroom-availability" },
  { path: "/schedules" },
  { path: "/syllabus" },
  { path: "/articles" },
  { path: "/benefits" },
  { path: "/about" },
  { path: "/contact" },
  { path: "/privacy-policy" },
  { path: "/terms" },
];

async function GET() {
  // Read per request: Workers freeze the clock while a module evaluates.
  const LASTMOD = new Date().toISOString();
  // A database outage still serves the static routes.
  const articles = await db
    .select({ slug: articlesTable.slug, updatedAt: articlesTable.updatedAt })
    .from(articlesTable)
    .where(eq(articlesTable.status, "published"))
    .orderBy(desc(articlesTable.publishedAt))
    .catch((err) => {
      console.error("[sitemap] articles unavailable", err);
      return [];
    });

  const sitemap = generateSiteMap([
    ...staticRoutes.map((route) => ({
      ...route,
      date: LASTMOD,
      priority: route.path === "/" ? 1 : 0.8,
      changefreq: "daily",
    })),
    ...articles.map((article) => ({
      path: `/articles/${article.slug}`,
      date: article.updatedAt.toISOString(),
      priority: 0.7,
      changefreq: "monthly",
    })),
  ]);

  // Send the XML to the browser
  return new Response(sitemap, {
    status: 200,
    headers: {
      "Content-Type": "text/xml",
    },
  });
}

function escapeXml(unsafe: string) {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      case '"':
        return "&quot;";
      default:
        return "";
    }
  });
}

function generateSiteMap(
  pages: { path: string; date: string; priority: number; changefreq: string }[]
) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9 http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
${pages
  .map(
    (page) => `
    <url>
        <loc>${APP_URL}${escapeXml(page.path)}</loc>
        <lastmod>${escapeXml(page.date)}</lastmod>
        <changefreq>${page.changefreq}</changefreq>
        <priority>${page.priority}</priority>
    </url>`
  )
  .join("")}
</urlset>`;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: { handlers: { GET: () => GET() } },
});
