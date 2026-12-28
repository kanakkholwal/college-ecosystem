/** Postgres unique_violation (23505); replaces Mongo's E11000 check. Pass `constraint` to match one index. */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const e = (err as { cause?: unknown })?.cause ?? err;
  if (typeof e !== "object" || e === null) return false;
  const { code, constraint: name } = e as { code?: unknown; constraint?: unknown };
  return code === "23505" && (!constraint || name === constraint);
}

/** Postgres foreign_key_violation (23503): a referenced row is missing. */
export function isForeignKeyViolation(err: unknown): boolean {
  const e = (err as { cause?: unknown })?.cause ?? err;
  return typeof e === "object" && e !== null && (e as { code?: unknown }).code === "23503";
}
