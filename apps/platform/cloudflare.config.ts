import { bindings, defineConfig } from "cf/config";

// Secondary Cloudflare account (CLOUDFLARE_ACCOUNT_ID), next to the server Worker.
// Decision (product): app.nith.eu.org stays the canonical URL (BETTER_AUTH_URL, email links);
// nith.eu.org and platform.nith.eu.org serve the same app.
export default defineConfig({
  worker: {
    name: "platform",
    // Dates from 2026-08-04 turn on nodejs_compat (v2) by default, process.env included.
    compatibilityDate: "2026-12-01",
    entrypoint: "@tanstack/react-start/server-entry",
    observability: { enabled: true },
    workersDev: true,
    domains: ["app.nith.eu.org", "nith.eu.org", "platform.nith.eu.org"],
    // Required keys only (a deploy fails without them). A deploy replaces plain values with these;
    // optional secrets live on the Worker and are listed in src/types/global-env.ts.
    env: {
      // Read at runtime (email provider, auth origins); Vite does not bake it into the server build.
      NODE_ENV: bindings.text("production"),
      BETTER_AUTH_URL: bindings.text("https://app.nith.eu.org"),
      BASE_SERVER_URL: bindings.secret(),
      GA_PROPERTY_ID: bindings.text("381127908"),
      // Shared read cache (src/lib/cache): GitHub and analytics stats survive isolate restarts, so the
      // APIs are called about once per TTL instead of per cold isolate. cf deploy provisions it.
      CACHE_KV: bindings.kv(),
      DATABASE_URL: bindings.secret(),
      BETTER_AUTH_SECRET: bindings.secret(),
      GOOGLE_ID: bindings.secret(),
      GOOGLE_SECRET: bindings.secret(),
      SERVER_IDENTITY: bindings.secret(),
    },
  },
});
