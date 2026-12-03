import { createFileRoute } from "@tanstack/react-router";
import { appConfig } from "~/project.config";

const APP_URL = appConfig.url;

const staticRoutes = [
  { path: "/" },
  { path: "/auth/sign-in" },
  { path: "/results" },
  { path: "/academic-calendar" },
  { path: "/classroom-availability" },
  { path: "/schedules" },
  { path: "/syllabus" },
  { path: "/announcements" },
  { path: "/community" },
  { path: "/polls" },
];

async function GET() {
  // Read per request: Workers freeze the clock while a module evaluates.
  const LASTMOD = new Date().toISOString();
  // Optionally, fetch dynamic routes here (e.g., blog posts)
  // const dynamicRoutes = await fetchDynamicRoutes();

  const sitemap = generateSiteMap([
    ...staticRoutes.map((route) => ({
      ...route,
      date: LASTMOD,
      priority: route.path === "/" ? 1 : 0.8,
      changefreq: "daily",
    })),
    // ...dynamicRoutes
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
<urlset xmlns="https://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9 http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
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
