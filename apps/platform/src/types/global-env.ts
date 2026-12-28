import { z } from "zod";

const envVariables = z.object({
  // Server Side
  GOOGLE_ID: z.string(),
  GOOGLE_SECRET: z.string(),

  BETTER_AUTH_SECRET: z.string(),
  BETTER_AUTH_URL: z.string(),

  DATABASE_URL: z.string(),

  NODE_ENV: z.string().default("testing"),

  // ai
  DEEPSEEK_API_KEY: z.string(),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string(),

  // Server-only: never expose it as NEXT_PUBLIC_*, the browser bundle is public.
  SERVER_IDENTITY: z.string(),
  BASE_SERVER_URL: z.string().url(),
  NEXT_PUBLIC_BASE_SERVER_URL: z.string().url(),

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

  // Client Side
  NEXT_PUBLIC_SUPABASE_URL: z.string(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string(),
});

envVariables.parse(process.env);

declare global {
  namespace NodeJS {
    interface ProcessEnv extends z.infer<typeof envVariables> {}
  }
}
