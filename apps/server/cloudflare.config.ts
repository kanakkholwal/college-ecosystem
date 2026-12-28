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
    // The only public URL: nith.eu.org is on the main account, and routes or custom domains can
    // only use zones in the Worker's own account (tried: error 10082 / 10084).
    workersDev: true,
    domains:["server.nith.eu.org"],
    env: {
      DATABASE_URL: bindings.secret(),
      SERVER_IDENTITY: bindings.secret(),
      // Workers Free allows 10 ms CPU per invocation and a page parses in ~2-3 ms, so 2 rolls per
      // message leave headroom; a full 5.4k-roll scrape is ~8.1k of the 10k daily queue operations.
      ROLLS_PER_MESSAGE: bindings.text("2"),
      SCRAPE_QUEUE: bindings.queue<ScrapeMessage>({ name: SCRAPE_QUEUE }),
    },
    triggers: [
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
