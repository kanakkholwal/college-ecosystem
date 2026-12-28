import { inArray, sql } from "drizzle-orm";
import { db } from "~/db/connect";
import { appState } from "~/db/schema";
import { consumeRateLimit } from "~/lib/rate-limit";

export const MIN_SUBMIT_MS = 3_000;
export const TOKEN_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const DUPLICATE_WINDOW_S = 24 * 60 * 60;

export const FEEDBACK_LIMITS = {
  burst: { max: 3, windowSeconds: 10 * 60 },
  daily: { max: 10, windowSeconds: 24 * 60 * 60 },
  // Caps the inbox even when every request comes from a fresh IP and address.
  global: { max: 200, windowSeconds: 24 * 60 * 60 },
} as const;

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

function signingSecret(): string {
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: runtime secret, not a build input
  const secret = process.env.BETTER_AUTH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET is required to sign feedback tokens");
  }
  return "dev-only-feedback-secret";
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(signingSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(data)));
}

export async function sha256(data: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(data)));
}

function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** `issuedAt.nonce.signature`; the server clock stamps it, so the client can't backdate the open time. */
export async function issueFeedbackToken(now = Date.now()): Promise<string> {
  const payload = `${now}.${crypto.randomUUID()}`;
  return `${payload}.${await hmac(`feedback:${payload}`)}`;
}

/** The token's nonce when it is genuine and between 3 seconds and 6 hours old. */
export async function verifyFeedbackToken(
  token: string,
  now = Date.now()
): Promise<string | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [issuedAt, nonce, signature] = parts;
  if (!sameHex(signature, await hmac(`feedback:${issuedAt}.${nonce}`))) {
    return null;
  }
  const age = now - Number(issuedAt);
  if (!Number.isFinite(age) || age < MIN_SUBMIT_MS || age > TOKEN_MAX_AGE_MS) {
    return null;
  }
  return nonce;
}

/** Hashed so the limiter tables never hold raw IPs or addresses. */
export async function identityKeys(who: {
  ip: string;
  userId?: string | null;
  email?: string | null;
}): Promise<string[]> {
  const keys = [`ip:${await sha256(`ip:${who.ip}`)}`];
  if (who.userId) keys.push(`user:${await sha256(`user:${who.userId}`)}`);
  if (who.email) {
    keys.push(`email:${await sha256(`email:${who.email.toLowerCase()}`)}`);
  }
  return keys;
}

export async function withinIdentityLimits(
  identities: string[]
): Promise<boolean> {
  const results = await Promise.all(
    identities.flatMap((id) => [
      consumeRateLimit({ key: `feedback:10m:${id}`, ...FEEDBACK_LIMITS.burst }),
      consumeRateLimit({ key: `feedback:1d:${id}`, ...FEEDBACK_LIMITS.daily }),
    ])
  );
  return results.every((r) => r.allowed);
}

export async function withinGlobalLimit(): Promise<boolean> {
  const { allowed } = await consumeRateLimit({
    key: "feedback:global",
    ...FEEDBACK_LIMITS.global,
  });
  return allowed;
}

function normaliseMessage(message: string): string {
  return message.toLowerCase().replace(/\s+/g, " ").trim();
}

export async function claimKeysFor(
  tokenNonce: string,
  identities: string[],
  message: string
): Promise<{ key: string; ttlSeconds: number }[]> {
  const messageHash = await sha256(normaliseMessage(message));
  const duplicates = await Promise.all(
    identities.map(async (id) => ({
      key: `feedback:dup:${await sha256(`${id}|${messageHash}`)}`,
      ttlSeconds: DUPLICATE_WINDOW_S,
    }))
  );
  return [
    {
      key: `feedback:token:${tokenNonce}`,
      ttlSeconds: TOKEN_MAX_AGE_MS / 1000,
    },
    ...duplicates,
  ];
}

/**
 * Atomically claims every key (a live row means used token or repeat message). All or nothing:
 * on any conflict the rows this call did insert are removed, so a rejected attempt can retry.
 */
export async function claimOnce(
  claims: { key: string; ttlSeconds: number }[]
): Promise<string[] | null> {
  const now = Date.now();
  const rows = await db
    .insert(appState)
    .values(
      claims.map(({ key, ttlSeconds }) => ({
        key,
        value: { kind: "feedback" },
        expiresAt: new Date(now + ttlSeconds * 1000),
      }))
    )
    .onConflictDoUpdate({
      target: appState.key,
      set: {
        value: sql`excluded.value`,
        expiresAt: sql`excluded.expires_at`,
        updatedAt: sql`now()`,
      },
      setWhere: sql`${appState.expiresAt} <= now()`,
    })
    .returning({ key: appState.key });

  const claimed = rows.map((r) => r.key);
  if (claimed.length === claims.length) return claimed;
  await releaseClaims(claimed);
  return null;
}

export async function releaseClaims(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  await db.delete(appState).where(inArray(appState.key, keys));
}
