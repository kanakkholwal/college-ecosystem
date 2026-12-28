import * as z from "zod";

export const FEEDBACK_TYPES = ["bug", "idea", "other"] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 2000;
export const MAX_URLS = 3;

/** Error details a caller hands to `openFeedback`; every field is optional and capped server side. */
export type FeedbackErrorContext = {
  code?: string;
  message?: string;
  digest?: string;
  path?: string;
};

const URL_PATTERN = /\bhttps?:\/\/|\bwww\.[a-z0-9-]+\.[a-z]/gi;

export function countUrls(text: string): number {
  return text.match(URL_PATTERN)?.length ?? 0;
}

// Keeps tab and newline; drops other C0/C1 controls, zero-width marks and bidi overrides.
function isStrippedChar(code: number): boolean {
  if (code === 0x09 || code === 0x0a) return false;
  return (
    code < 0x20 ||
    (code >= 0x7f && code <= 0x9f) ||
    (code >= 0x200b && code <= 0x200f) ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2066 && code <= 0x2069) ||
    code === 0xfeff
  );
}

export function stripControlChars(text: string): string {
  let out = "";
  for (const char of text) {
    if (!isStrippedChar(char.charCodeAt(0))) out += char;
  }
  return out;
}

const SECRET_PARAM = /token|code|state|secret|password|otp|key|sig/i;

/** Drops the hash and masks secret-looking query values (reset tokens, OAuth codes) before a URL is mailed. */
export function redactUrl(raw: string): string {
  try {
    const url = new URL(raw, "http://local");
    url.hash = "";
    for (const name of [...url.searchParams.keys()]) {
      if (SECRET_PARAM.test(name)) url.searchParams.set(name, "redacted");
    }
    return url.origin === "http://local"
      ? url.pathname + url.search
      : url.toString();
  } catch {
    return raw.split(/[?#]/)[0];
  }
}

const cleanText = (max: number) =>
  z
    .string()
    .transform((v) => stripControlChars(v).trim().slice(0, max))
    .optional();

export const messageSchema = z
  .string()
  .transform((v) => stripControlChars(v).trim())
  .pipe(
    z
      .string()
      .min(MESSAGE_MIN, `Write at least ${MESSAGE_MIN} characters`)
      .max(MESSAGE_MAX, `Keep it under ${MESSAGE_MAX} characters`)
      .refine(
        (v) => countUrls(v) <= MAX_URLS,
        `Include at most ${MAX_URLS} links`
      )
  );

export const feedbackFormSchema = z.object({
  type: z.enum(FEEDBACK_TYPES),
  message: messageSchema,
  email: z
    .string()
    .trim()
    .max(254)
    .email("Enter a valid email, or leave it empty")
    .or(z.literal("")),
});

export type FeedbackFormValues = z.input<typeof feedbackFormSchema>;

export const feedbackInputSchema = feedbackFormSchema.extend({
  token: z.string().max(200),
  // Honeypot: hidden from people, filled by naive bots.
  website: z.string().max(200).optional(),
  pageUrl: cleanText(500),
  userAgent: cleanText(400),
  appVersion: cleanText(60),
  context: z
    .object({
      code: cleanText(120),
      message: cleanText(500),
      digest: cleanText(120),
      path: cleanText(300),
    })
    .optional(),
});

export type FeedbackInput = z.input<typeof feedbackInputSchema>;

export type FeedbackResult =
  | { ok: true }
  | { ok: false; reason: "rate_limited" | "failed" };
