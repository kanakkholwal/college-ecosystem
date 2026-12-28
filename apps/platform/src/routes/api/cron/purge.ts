import { createFileRoute } from "@tanstack/react-router";
import { lte, sql } from "drizzle-orm";
import { db } from "~/db/connect";
import { announcements, appState, polls } from "~/db/schema";

const NO_STORE = { "Cache-Control": "no-store" };

function authorized(request: Request) {
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: runtime secret, not a build input
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

/** Replaces Mongo's TTL indexes; readers already filter, so a missed run only keeps dead rows longer. */
async function POST(request: Request) {
  if (!authorized(request)) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE }
    );
  }
  try {
    const [announcementRows, pollRows, stateRows] = await Promise.all([
      db
        .delete(announcements)
        .where(lte(announcements.expiresAt, sql`now()`))
        .returning({ id: announcements.id }),
      db
        .delete(polls)
        .where(lte(polls.closesAt, sql`now() - interval '7 days'`))
        .returning({ id: polls.id }),
      db
        .delete(appState)
        .where(lte(appState.expiresAt, sql`now()`))
        .returning({ key: appState.key }),
    ]);
    return Response.json(
      {
        announcements: announcementRows.length,
        polls: pollRows.length,
        appState: stateRows.length,
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("[cron] purge failed", error);
    return Response.json(
      { error: "Purge failed" },
      { status: 500, headers: NO_STORE }
    );
  }
}

export const Route = createFileRoute("/api/cron/purge")({
  server: {
    handlers: {
      POST: ({ request }) => POST(request),
    },
  },
});
