// Fails (exit 1) when apps/server's mirror of the results and scraping tables drifts from this app's schema.
// Usage (from apps/platform): ../../node_modules/.bin/tsx scripts/check-db-contract.ts
import { is, SQL } from "drizzle-orm";
import {
  getTableConfig,
  type PgColumn,
  type PgTable,
} from "drizzle-orm/pg-core";
import * as server from "../../server/src/db/schema";
import * as results from "../src/db/schema/results";
import * as scraping from "../src/db/schema/scraping";

const MIRRORED = [
  "results",
  "scrape_tasks",
  "scrape_task_items",
  "scrape_header_schemes",
];

function tablesOf(mod: Record<string, unknown>) {
  const out = new Map<string, PgTable>();
  for (const value of Object.values(mod)) {
    if (
      value &&
      typeof value === "object" &&
      Symbol.for("drizzle:IsDrizzleTable") in value
    ) {
      const table = value as PgTable;
      out.set(getTableConfig(table).name, table);
    }
  }
  return out;
}

/** The generated expression as text; both schemas write it with `sql` and no params. */
function generatedText(column: PgColumn) {
  const as = column.generated?.as;
  if (!as) return null;
  if (is(as, SQL)) {
    return as.queryChunks
      .map((c) =>
        typeof c === "object" && c && "value" in c
          ? (c.value as string[]).join("")
          : String(c)
      )
      .join("");
  }
  return typeof as === "function" ? "<fn>" : String(as);
}

function describe(column: PgColumn) {
  return {
    type: column.getSQLType(),
    notNull: column.notNull,
    primary: column.primary,
    unique: column.isUnique,
    generated: column.generated
      ? `${column.generated.type}: ${generatedText(column)}`
      : null,
  };
}

const platform = tablesOf({ ...results, ...scraping });
const mirror = tablesOf(server);
const problems: string[] = [];

for (const name of MIRRORED) {
  const a = platform.get(name);
  const b = mirror.get(name);
  if (!a || !b) {
    problems.push(`${name}: missing in ${a ? "apps/server" : "apps/platform"}`);
    continue;
  }
  const colsA = new Map(getTableConfig(a).columns.map((c) => [c.name, c]));
  const colsB = new Map(getTableConfig(b).columns.map((c) => [c.name, c]));
  for (const col of new Set([...colsA.keys(), ...colsB.keys()])) {
    const ca = colsA.get(col);
    const cb = colsB.get(col);
    if (!ca || !cb) {
      problems.push(
        `${name}.${col}: missing in ${ca ? "apps/server" : "apps/platform"}`
      );
      continue;
    }
    const da = describe(ca);
    const db = describe(cb);
    for (const key of Object.keys(da) as (keyof typeof da)[]) {
      if (da[key] !== db[key]) {
        problems.push(
          `${name}.${col}.${key}: platform=${da[key]} server=${db[key]}`
        );
      }
    }
  }
  const pk = (t: PgTable) =>
    getTableConfig(t)
      .primaryKeys.map((k) => k.columns.map((c) => c.name).join(","))
      .join(";");
  if (pk(a) !== pk(b)) problems.push(`${name}: composite primary key differs`);
}
for (const name of mirror.keys()) {
  if (!MIRRORED.includes(name))
    problems.push(`${name}: apps/server declares a table outside the contract`);
}

if (problems.length > 0) {
  console.error(
    `DB contract drift (${problems.length}):\n  ${problems.join("\n  ")}`
  );
  process.exit(1);
}
console.log(`DB contract OK: ${MIRRORED.join(", ")} match.`);
