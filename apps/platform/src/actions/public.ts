import { createServerFn } from "@tanstack/react-start";
import { sql } from "drizzle-orm";
import { db } from "~/db/connect";
import { sessions, users } from "~/db/schema/auth-schema";

export type PublicStats = { sessionCount: number; userCount: number };

// GitHub counts come from ~/lib/github-stats, which caches them; this stays DB-only.
const getPublicStatsServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<PublicStats> => {
    const session_promise = db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(sessions)
      .execute();
    const user_promise = db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(users)
      .execute();
    const [session_result, user_result] = await Promise.allSettled([
      session_promise,
      user_promise,
    ]);
    const sessionCount =
      session_result.status === "fulfilled" ? session_result.value[0].count : 0;
    const userCount =
      user_result.status === "fulfilled" ? user_result.value[0].count : 0;

    return { sessionCount, userCount };
  }
);

export const getPublicStats = async () => {
  const result = await getPublicStatsServerFn();
  return result;
};
