import { bindings, defineConfig } from "cf/config";

// Secondary Cloudflare account (CLOUDFLARE_ACCOUNT_ID), next to the server Worker.
// Decision (product): app.nith.eu.org stays the canonical URL (BETTER_AUTH_URL, email links);
// nith.eu.org and platform.nith.eu.org serve the same app once domains are attached.
export default defineConfig({
  worker: {
    name: "platform",
    // Dates from 2026-08-04 turn on nodejs_compat (v2) by default, process.env included.
    compatibilityDate: "2026-12-01",
    entrypoint: "@tanstack/react-start/server-entry",
    observability: { enabled: true },
    // Also kept on as a fallback URL: platform.college-ecosystem.workers.dev.
    workersDev: true,
    domains: ["app.nith.eu.org", "nith.eu.org", "platform.nith.eu.org"],
    // Plain values only. A deploy replaces settings with these, so anything else (mail, AI, GA key,
    // GitHub token, cron secret) is set as a secret on the Worker, where it persists.
    env: {
      BETTER_AUTH_URL: bindings.text("https://app.nith.eu.org"),
      BASE_SERVER_URL: bindings.secret(),
      GA_PROPERTY_ID: bindings.text("381127908"),
      DATABASE_URL: bindings.secret(),
      BETTER_AUTH_SECRET: bindings.secret(),
      GOOGLE_ID: bindings.secret(),
      GOOGLE_SECRET: bindings.secret(),
      SERVER_IDENTITY: bindings.secret(),
    },
  },
});
