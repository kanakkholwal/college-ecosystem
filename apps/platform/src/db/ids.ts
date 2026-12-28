import { z } from "zod";

// Decision (architecture): rows copied from MongoDB keep their 24-hex ObjectId as a text key, so
// URLs, users.hostel_id and comment page keys keep working; new rows get UUIDv7 strings.

const legacyObjectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Not a valid id");

/** Any id the app's tables hold: a legacy ObjectId or a UUID. Use it to validate route and form input. */
export const entityIdSchema = z.union([
  z.string().uuid(),
  legacyObjectIdSchema,
]);

export const isEntityId = (value: unknown): value is string =>
  entityIdSchema.safeParse(value).success;

/** Time-ordered UUIDv7 (RFC 9562): 48-bit ms timestamp, version 7, variant 10, random rest. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let ms = Date.now();
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ms & 0xff;
    ms = Math.floor(ms / 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    ""
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
