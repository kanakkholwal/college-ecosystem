import type { MiddlewareHandler } from "hono";
import type { Bindings } from "./env";

const encoder = new TextEncoder();
const sha256 = async (value: string) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));

/** Compares digests in constant time, so neither length nor content leaks through timing. */
async function sameSecret(given: string, expected: string) {
  const [a, b] = await Promise.all([sha256(given), sha256(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// Only the platform's server side calls this API, so every /api request carries its identity.
// Trimmed because secret stores often add a trailing newline.
export const requireServerIdentity: MiddlewareHandler<{
  Bindings: Bindings;
}> = async (c, next) => {
  const expected = c.env.SERVER_IDENTITY?.trim();
  if (!expected) {
    console.error("[identity] SERVER_IDENTITY is not set");
    return c.json(
      { error: true, message: "Server misconfigured", data: null },
      500
    );
  }
  const given = c.req.header("X-Authorization")?.trim() ?? "";
  if (!(await sameSecret(given, expected))) {
    return c.json(
      { error: true, message: "Missing or invalid authorization", data: null },
      403
    );
  }
  await next();
};
