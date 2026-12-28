import { z } from "zod";

// Mirrors apps/platform/cloudflare.config.ts: required keys are declared there (a deploy fails
// without them); optional ones are secrets set on the Worker, and each feature degrades without its own.
const envVariables = z.object({
  // Required on the Worker
  DATABASE_URL: z.string(),
  BETTER_AUTH_SECRET: z.string(),
  BETTER_AUTH_URL: z.string(),
  GOOGLE_ID: z.string(),
  GOOGLE_SECRET: z.string(),
  // Server-only: never expose it as NEXT_PUBLIC_*, the browser bundle is public.
  SERVER_IDENTITY: z.string(),
  BASE_SERVER_URL: z.string().url(),

  NODE_ENV: z.string().default("testing"),

  // AI document imports; read by @ai-sdk/google itself.
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),

  // Authorizes POST /api/cron/purge (expired announcements, old polls, stale app_state).
  CRON_SECRET: z.string().optional(),

  // email: see src/lib/email/providers.ts for what each provider needs
  EMAIL_PROVIDER: z
    .enum(["mail-server", "smtp", "resend", "brevo", "console"])
    .optional(),
  MAIL_EMAIL: z.string().optional(),
  MAIL_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  EMAIL_REPLY_TO: z.string().optional(),
  EMAIL_ASSET_BASE_URL: z.string().url().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().optional(),
  SMTP_SECURE: z.enum(["true", "false"]).optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  BREVO_SMTP_LOGIN: z.string().optional(),
  BREVO_SMTP_KEY: z.string().optional(),

  // Homepage stats (src/lib/github-stats.ts, src/lib/analytics). Server-only; each block hides when unset.
  // Service account key JSON; the account needs Viewer on the GA4 property.
  GA_SERVICE_ACCOUNT_KEY: z.string().optional(),
  // Numeric GA4 property id (Admin > Property details), not the G- measurement id.
  GA_PROPERTY_ID: z.string().optional(),
  // Any GitHub token, no scopes: star chart, contributors and higher rate limits.
  GITHUB_TOKEN: z.string().optional(),

  // Builder Club intake (inactive until set).
  NOTION_TOKEN: z.string().optional(),
  NOTION_DATABASE_ID: z.string().optional(),

  // Build time, inlined into the client bundle.
  NEXT_PUBLIC_BASE_SERVER_URL: z.string().url().optional(),
  NEXT_PUBLIC_APP_VERSION: z.string().optional(),
});

envVariables.parse(process.env);

declare global {
  namespace NodeJS {
    interface ProcessEnv extends z.infer<typeof envVariables> {}
  }
}
