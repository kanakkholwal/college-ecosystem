import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

// Decision (architecture): durable workflow state (e.g. the hostel allotment process) that must survive
// restarts and work on any runtime. Read caches stay in lib/cache (memory or KV) so hits never wake Neon.
export const appState = pgTable(
  "app_state",
  {
    key: text("key").primaryKey(),
    value: jsonb("value").$type<unknown>().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("app_state_expires_idx").on(t.expiresAt)]
);
