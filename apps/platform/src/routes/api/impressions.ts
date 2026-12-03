import { createFileRoute } from "@tanstack/react-router";
import { FALLBACK_STATS, recordImpression } from "~/lib/third-party/github";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/** One call per page view: records the impression upstream and returns the fresh total. */
async function POST(_request: Request) {
  // Local and preview builds must not inflate the production counter.
  if (process.env.NODE_ENV !== "production") {
    return Response.json(
      { count: FALLBACK_STATS.visitors, recorded: false },
      { headers: NO_STORE }
    );
  }
  const count = await recordImpression();
  return Response.json({ count, recorded: true }, { headers: NO_STORE });
}

export const Route = createFileRoute("/api/impressions")({
  server: {
    handlers: {
      POST: ({ request }) => POST(request),
    },
  },
});
