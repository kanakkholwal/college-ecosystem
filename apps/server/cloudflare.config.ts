import { bindings, defineConfig, triggers } from "cf/config";
import type { ScrapeMessage } from "./src/env.ts";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

const SCRAPE_QUEUE = "result-scrape";


export default defineConfig({
  worker: {
    name: "server",
    // Dates from 2026-08-04 turn on nodejs_compat (v2) by default, so no compatibility flags.
    compatibilityDate: "2026-12-01",
    entrypoint,
    observability: { enabled: true },
    // Kept on next to the route: the platform can always fall back to workers.dev.
    workersDev: true,
    env: {
      DATABASE_URL: bindings.secret(),
      SERVER_IDENTITY: bindings.secret(),
      // Workers Free allows 10 ms CPU per invocation and a page parses in ~2-3 ms, so 2 rolls per
      // message leave headroom; a full 5.4k-roll scrape is ~8.1k of the 10k daily queue operations.
      ROLLS_PER_MESSAGE: bindings.text("2"),
      SCRAPE_QUEUE: bindings.queue<ScrapeMessage>({ name: SCRAPE_QUEUE }),
    },
    triggers: [
      // Trial: the zone is on the main account; a route names it explicitly (domains cannot).
      triggers.fetch({ pattern: "server.nith.eu.org/*", zone: "nith.eu.org" }),
      triggers.queue({
        name: SCRAPE_QUEUE,
        maxBatchSize: 1,
        // Five in flight matches the old 5-wide batches against the college site.
        maxConcurrency: 5,
        maxRetries: 5,
        retryDelay: 30,
      }),
    ],
  },
});
