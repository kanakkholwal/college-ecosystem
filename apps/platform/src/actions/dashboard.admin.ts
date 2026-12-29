import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import type { InferSelectModel } from "drizzle-orm";
import { desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { auth } from "~/auth";
import { getAuthErrorMessage, toAuthErrorLike } from "~/auth/errors";
import {
  assertAdmin as assertAdminSession,
  getCurrentSession,
  isAdminLike,
} from "~/auth/guards";
import { ROLES_ENUMS } from "~/constants";
import { hostelIdSchema } from "~/constants/hostel_n_outpass";
import { db } from "~/db/connect";
import { events, results, spacePosts } from "~/db/schema";
import { accounts, sessions, users } from "~/db/schema/auth-schema";
import { parseUserAgent } from "~/features/[moderator]/dashboards/admin/user-agent";
import { flushAllRedisKeys } from "~/lib/redis";
import {
  calculateGrowthPercentage,
  calculateTrend,
  type DateRange,
  type GraphDataPoint,
  generateGraphData,
  getDateRanges,
  getPeriodLabel,
  type PeriodSummary,
  TIME_INTERVALS,
  type TimeInterval,
} from "~/utils/process";
import { updateHostelStudent } from "./hostel.core";

const SELF_EDITABLE_FIELDS = ["gender", "other_emails"] as const;
// The fields the admin user page edits; `role` is added for full admins only.
const ADMIN_EDITABLE_FIELDS = [
  "displayUsername",
  "department",
  "hostelId",
  "gender",
  "other_roles",
  "other_emails",
] as const;

async function isServerIdentity() {
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: runtime secret, not a build input
  const expected = process.env.SERVER_IDENTITY;
  if (!expected) return false;
  return getRequest().headers.get("x-authorization") === expected;
}

async function assertAdmin(options: { allowServerIdentity?: boolean } = {}) {
  if (options.allowServerIdentity && (await isServerIdentity())) return;
  await assertAdminSession();
}

export interface UserCountAndGrowthResult {
  currentPeriodCount: number;
  totalUsers: number;
  growth: number;
  growthPercent: number;
  trend: -1 | 1 | 0;
  periodStart: Date;
  periodEnd: Date;
  previousPeriodCount: number;
  graphData: GraphDataPoint[];
  summary: {
    currentPeriod: PeriodSummary;
    previousPeriod: PeriodSummary;
  };
}

function truncateBy(timeInterval: TimeInterval) {
  switch (timeInterval) {
    case "last_hour":
      return sql.raw("'minute'");
    case "last_24_hours":
      return sql.raw("'hour'");
    case "last_year":
      return sql.raw("'month'");
    default:
      return sql.raw("'day'");
  }
}

type CreatedAtColumn = typeof users.createdAt | typeof sessions.createdAt;
type CountedTable = typeof users | typeof sessions;

/** One grouped query over both periods, split in memory (was two round trips). */
async function fetchTimeSeries(
  table: CountedTable,
  column: CreatedAtColumn,
  timeInterval: TimeInterval,
  current: DateRange,
  previous: DateRange
) {
  const bucket = sql`DATE_TRUNC(${truncateBy(timeInterval)}, ${column})`;
  const rows = await db
    .select({
      timestamp: sql<Date>`${bucket}`.as("timestamp"),
      count: sql<number>`COUNT(*)::int`.as("count"),
    })
    .from(table)
    .where(sql`${column} >= ${previous.start} AND ${column} <= ${current.end}`)
    .groupBy(bucket)
    .orderBy(bucket);

  const currentData: { timestamp: Date; count: number }[] = [];
  const previousData: { timestamp: Date; count: number }[] = [];
  for (const row of rows) {
    const point = { timestamp: new Date(row.timestamp), count: row.count };
    (point.timestamp >= current.start ? currentData : previousData).push(point);
  }
  return { currentData, previousData };
}

function periodSummary(
  timeInterval: TimeInterval,
  current: DateRange,
  previous: DateRange,
  currentCount: number,
  previousCount: number
) {
  return {
    currentPeriod: {
      start: current.start,
      end: current.end,
      count: currentCount,
      label: getPeriodLabel(timeInterval, "current"),
    },
    previousPeriod: {
      start: previous.start,
      end: previous.end,
      count: previousCount,
      label: getPeriodLabel(timeInterval, "previous"),
    },
  };
}

const computeUserGrowth = cache(
  async (timeInterval: TimeInterval): Promise<UserCountAndGrowthResult> => {
    const { current, previous } = getDateRanges(timeInterval, new Date());
    const col = users.createdAt;
    const [counts, timeSeries] = await Promise.all([
      db
        .select({
          total: sql<number>`COUNT(*)::int`,
          current: sql<number>`(COUNT(*) FILTER (WHERE ${col} >= ${current.start} AND ${col} <= ${current.end}))::int`,
          previous: sql<number>`(COUNT(*) FILTER (WHERE ${col} >= ${previous.start} AND ${col} < ${current.start}))::int`,
        })
        .from(users),
      fetchTimeSeries(users, col, timeInterval, current, previous),
    ]);

    const totalUsers = counts[0]?.total ?? 0;
    const currentPeriodCount = counts[0]?.current ?? 0;
    const previousPeriodCount = counts[0]?.previous ?? 0;
    const growth = currentPeriodCount - previousPeriodCount;

    return {
      currentPeriodCount,
      totalUsers,
      growth,
      growthPercent: calculateGrowthPercentage(
        currentPeriodCount,
        previousPeriodCount
      ),
      trend: calculateTrend(growth),
      periodStart: current.start,
      periodEnd: current.end,
      previousPeriodCount,
      graphData: generateGraphData(timeSeries, timeInterval),
      summary: periodSummary(
        timeInterval,
        current,
        previous,
        currentPeriodCount,
        previousPeriodCount
      ),
    };
  }
);

/** User count and growth for a period. Admins, or the server identity header (/api/stats). */
const users_CountAndGrowthServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [TimeInterval])
  .handler(
    async ({ data: [timeInterval] }): Promise<UserCountAndGrowthResult> => {
      await assertAdmin({ allowServerIdentity: true });
      try {
        return await computeUserGrowth(timeInterval);
      } catch (error) {
        throw new Error(
          `Failed to calculate user count and growth: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
      }
    }
  );

export const users_CountAndGrowth = async (timeInterval: TimeInterval) => {
  const result = await users_CountAndGrowthServerFn({ data: [timeInterval] });
  return result;
};

export interface SessionCountAndGrowthResult {
  currentPeriodCount: number;
  totalSessions: number;
  activeSessions: number;
  /** Distinct users holding an unexpired session. */
  activeUsers: number;
  growth: number;
  growthPercent: number;
  trend: -1 | 1 | 0;
  periodStart: Date;
  periodEnd: Date;
  previousPeriodCount: number;
  graphData: GraphDataPoint[];
  summary: {
    currentPeriod: PeriodSummary;
    previousPeriod: PeriodSummary;
  };
  uniqueUsers: number;
  avgSessionsPerUser: number;
}

const computeSessionGrowth = cache(
  async (timeInterval: TimeInterval): Promise<SessionCountAndGrowthResult> => {
    const now = new Date();
    const { current, previous } = getDateRanges(timeInterval, now);
    const col = sessions.createdAt;
    const inCurrent = sql`${col} >= ${current.start} AND ${col} <= ${current.end}`;
    const [counts, timeSeries] = await Promise.all([
      db
        .select({
          total: sql<number>`COUNT(*)::int`,
          active: sql<number>`(COUNT(*) FILTER (WHERE ${sessions.expiresAt} >= ${now}))::int`,
          activeUsers: sql<number>`(COUNT(DISTINCT ${sessions.userId}) FILTER (WHERE ${sessions.expiresAt} >= ${now}))::int`,
          current: sql<number>`(COUNT(*) FILTER (WHERE ${inCurrent}))::int`,
          previous: sql<number>`(COUNT(*) FILTER (WHERE ${col} >= ${previous.start} AND ${col} < ${current.start}))::int`,
          uniqueUsers: sql<number>`(COUNT(DISTINCT ${sessions.userId}) FILTER (WHERE ${inCurrent}))::int`,
        })
        .from(sessions),
      fetchTimeSeries(sessions, col, timeInterval, current, previous),
    ]);

    const row = counts[0];
    const currentPeriodCount = row?.current ?? 0;
    const previousPeriodCount = row?.previous ?? 0;
    const uniqueUsers = row?.uniqueUsers ?? 0;
    const growth = currentPeriodCount - previousPeriodCount;

    return {
      currentPeriodCount,
      totalSessions: row?.total ?? 0,
      activeSessions: row?.active ?? 0,
      activeUsers: row?.activeUsers ?? 0,
      growth,
      growthPercent: calculateGrowthPercentage(
        currentPeriodCount,
        previousPeriodCount
      ),
      trend: calculateTrend(growth),
      periodStart: current.start,
      periodEnd: current.end,
      previousPeriodCount,
      graphData: generateGraphData(timeSeries, timeInterval),
      summary: periodSummary(
        timeInterval,
        current,
        previous,
        currentPeriodCount,
        previousPeriodCount
      ),
      uniqueUsers,
      avgSessionsPerUser:
        uniqueUsers > 0
          ? Number((currentPeriodCount / uniqueUsers).toFixed(2))
          : 0,
    };
  }
);

/** Session count and growth for a period. Admins, or the server identity header (/api/stats). */
const sessions_CountAndGrowthServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [TimeInterval])
  .handler(
    async ({ data: [timeInterval] }): Promise<SessionCountAndGrowthResult> => {
      await assertAdmin({ allowServerIdentity: true });
      try {
        return await computeSessionGrowth(timeInterval);
      } catch (error) {
        throw new Error(
          `Failed to calculate session count and growth: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
      }
    }
  );

export const sessions_CountAndGrowth = async (timeInterval: TimeInterval) => {
  const result = await sessions_CountAndGrowthServerFn({
    data: [timeInterval],
  });
  return result;
};

interface PlatformDBStats {
  results: number;
  polls: number;
  communityPosts: number;
  events: number;
}

const getPlatformDBStatsServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<PlatformDBStats> => {
    await assertAdmin();
    try {
      // Exact counts: the largest table holds a few thousand rows.
      const [counts] = await db
        .select({
          results: sql<number>`(SELECT COUNT(*)::int FROM ${results})`,
          polls: sql<number>`(SELECT COUNT(*)::int FROM ${spacePosts} WHERE ${spacePosts.kind} = 'poll')`,
          communityPosts: sql<number>`(SELECT COUNT(*)::int FROM ${spacePosts} WHERE ${spacePosts.kind} = 'text')`,
          events: sql<number>`(SELECT COUNT(*)::int FROM ${events})`,
        })
        .from(sql`(SELECT 1) AS one`);
      return counts;
    } catch (error) {
      console.error("Error counting platform collections:", error);
      return { results: 0, polls: 0, communityPosts: 0, events: 0 };
    }
  }
);

export const getPlatformDBStats = async () => {
  const result = await getPlatformDBStatsServerFn();
  return result;
};

const flushCacheServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<boolean> => {
    await assertAdmin();
    return flushAllRedisKeys();
  }
);

export const flushCache = async () => {
  const result = await flushCacheServerFn();
  return result;
};

type User = InferSelectModel<typeof users>;

const getUserServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [userId] }): Promise<User | null> => {
    await assertAdmin();
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
      .execute();

    return user.length > 0 ? user[0] : null;
  });

export const getUser = async (userId: string) => {
  const result = await getUserServerFn({ data: [userId] });
  return result;
};

/** Admins may edit profile and access fields; everyone else only their own gender (once) and extra emails. */
const updateUserServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, Partial<User>])
  .handler(async ({ data: [userId, data] }): Promise<User | null> => {
    try {
      const session = await getCurrentSession();
      if (!session) throw new Error("Unauthorized");
      const isAdmin = isAdminLike(session.user);
      if (!isAdmin && session.user.id !== userId) {
        throw new Error("Unauthorized");
      }

      // Allow-listed so a client can't set id, email or emailVerified, and a moderator can't grant `role`.
      const editable: readonly (keyof User)[] = isAdmin
        ? session.user.role === ROLES_ENUMS.ADMIN
          ? [...ADMIN_EDITABLE_FIELDS, "role"]
          : ADMIN_EDITABLE_FIELDS
        : SELF_EDITABLE_FIELDS;
      let patch: Partial<User> = {};
      for (const field of editable) {
        if (field in data) Object.assign(patch, { [field]: data[field] });
      }
      if (!isAdmin && session.user.gender !== "not_specified")
        delete patch.gender;
      if (Object.keys(patch).length === 0) throw new Error("Nothing to update");
      if ("hostelId" in patch) {
        const hostelId = hostelIdSchema.safeParse(patch.hostelId);
        if (!hostelId.success) throw new Error("Invalid hostel id");
        patch = { ...patch, hostelId: hostelId.data };
      }

      await db.update(users).set(patch).where(eq(users.id, userId)).execute();
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (isAdmin && "hostelId" in patch && user) {
        // Clearing must sync too, or a removed resident keeps hostel access through hostel_students.
        const synced = await updateHostelStudent(user.email, {
          hostelId: patch.hostelId ?? null,
        });
        // Staff and not-yet-imported students have no hostel record; the Postgres change still stands.
        if (!synced.ok && synced.error !== "Hostel student not found") {
          throw new Error(synced.error);
        }
      }
      return user ?? null;
    } catch (error) {
      console.error(error);
      return null;
    }
  });

export const updateUser = async (userId: string, data: Partial<User>) => {
  const result = await updateUserServerFn({ data: [userId, data] });
  return result;
};

const changeUserPasswordServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, string])
  .handler(
    async ({
      data: [userId, newPassword],
    }): Promise<{ ok: true } | { ok: false; error: string }> => {
      const session = await getCurrentSession();
      if (
        !session ||
        session.user.id !== userId ||
        session.user.role !== ROLES_ENUMS.ADMIN
      ) {
        return { ok: false, error: "You can only change your own password." };
      }
      try {
        // Plugins like haveIBeenPwned hook password.hash and need an endpoint context, so go through the API.
        await auth.api.setUserPassword({
          headers: getRequest().headers,
          body: { userId, newPassword },
        });
        return { ok: true };
      } catch (error) {
        console.error("Error changing user password:", error);
        return {
          ok: false,
          error: getAuthErrorMessage(toAuthErrorLike(error)),
        };
      }
    }
  );

export const changeUserPassword = async (
  userId: string,
  newPassword: string
) => {
  const result = await changeUserPasswordServerFn({
    data: [userId, newPassword],
  });
  return result;
};

export type AdminSessionRow = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
  expiresAt: Date;
  impersonated: boolean;
};

/** A user's sessions without their tokens. better-auth's admin middleware gates the call. */
const getUserSessionsServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [userId] }): Promise<AdminSessionRow[]> => {
    const { sessions: rows } = await auth.api.listUserSessions({
      headers: getRequest().headers,
      body: { userId },
    });
    return rows.map((row) => ({
      id: row.id,
      userAgent: row.userAgent ?? null,
      ipAddress: row.ipAddress ?? null,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      impersonated: Boolean(
        (row as typeof row & { impersonatedBy?: string | null }).impersonatedBy
      ),
    }));
  });

export const getUserSessions = async (userId: string) => {
  const result = await getUserSessionsServerFn({ data: [userId] });
  return result;
};

/** Revokes one session by id so tokens never reach the browser. */
const revokeUserSessionByIdServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, string])
  .handler(async ({ data: [userId, sessionId] }): Promise<boolean> => {
    try {
      const requestHeaders = getRequest().headers;
      const { sessions: rows } = await auth.api.listUserSessions({
        headers: requestHeaders,
        body: { userId },
      });
      const target = rows.find((row) => row.id === sessionId);
      if (!target) return false;
      await auth.api.revokeUserSession({
        headers: requestHeaders,
        body: { sessionToken: target.token },
      });
      return true;
    } catch (error) {
      console.error("Error revoking session:", error);
      return false;
    }
  });

export const revokeUserSessionById = async (
  userId: string,
  sessionId: string
) => {
  const result = await revokeUserSessionByIdServerFn({
    data: [userId, sessionId],
  });
  return result;
};

const getUsersByRoleServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ role: string; count: number }[]> => {
    await assertAdmin();
    // Primary role (except the default "user") plus every secondary role, counted in SQL.
    const result = await db.execute<{ role: string; count: number }>(sql`
      SELECT role, COUNT(*)::int AS count FROM (
        SELECT ${users.role} AS role FROM ${users} WHERE ${users.role} <> 'user'
        UNION ALL
        SELECT unnest(${users.other_roles})::text AS role FROM ${users}
      ) AS all_roles
      GROUP BY role
    `);
    return result.rows.map((row) => ({
      role: String(row.role),
      count: Number(row.count),
    }));
  }
);

export const getUsersByRole = async () => {
  const result = await getUsersByRoleServerFn();
  return result;
};

const getUsersByDepartmentServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ department: string; count: number }[]> => {
    await assertAdmin();
    return db
      .select({
        department: users.department,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(users)
      .groupBy(users.department);
  }
);

export const getUsersByDepartment = async () => {
  const result = await getUsersByDepartmentServerFn();
  return result;
};

const getUsersByGenderServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<Record<string, number>> => {
    await assertAdmin();
    const result = await db
      .select({
        gender: users.gender,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(users)
      .groupBy(users.gender);
    return Object.fromEntries(result.map((row) => [row.gender, row.count]));
  }
);

export const getUsersByGender = async () => {
  const result = await getUsersByGenderServerFn();
  return result;
};

/** Distinct users with an unexpired session. */
const getActiveSessionsServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<number> => {
    await assertAdmin();
    const result = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${sessions.userId})::int` })
      .from(sessions)
      .where(sql`${sessions.expiresAt} > ${new Date()}`);
    return result[0]?.count ?? 0;
  }
);

export const getActiveSessions = async () => {
  const result = await getActiveSessionsServerFn();
  return result;
};

// --- Recent activity ---

export type SignUpMethod = "google" | "password" | "imported" | "other";
export type ActivityDetails = "compact" | "full";

export interface ActivityQuery {
  period: TimeInterval;
  limit?: number;
  offset?: number;
  /** "full" adds email, IP, raw user agent and expiry; still never tokens. */
  details?: ActivityDetails;
}

export interface ActivityUser {
  id: string;
  name: string;
  username: string;
  image: string | null;
  role: string;
  otherRoles: string[];
  /** Part before the @; the full address only ships in `full`. */
  emailLocal: string;
  method: SignUpMethod;
}

export interface ActivityUserFull {
  email: string;
  department: string;
  providers: string[];
  emailVerified: boolean;
}

export interface SignInRow {
  id: string;
  createdAt: Date;
  lastActiveAt: Date;
  browser: string | null;
  os: string | null;
  mobile: boolean;
  online: boolean;
  active: boolean;
  impersonated: boolean;
  user: ActivityUser;
  full: null | {
    user: ActivityUserFull;
    ipAddress: string | null;
    userAgent: string | null;
    expiresAt: Date;
    impersonatedBy: string | null;
  };
}

export interface SignUpRow {
  createdAt: Date;
  user: ActivityUser;
  full: null | { user: ActivityUserFull };
}

export interface ActivityPage<T> {
  rows: T[];
  nextOffset: number | null;
}

// better-auth only bumps updatedAt on sign-in or its daily refresh, so this is "recently active", not presence.
const ONLINE_WINDOW_MS = 15 * 60 * 1000;

function signUpMethod(providers: string[]): SignUpMethod {
  if (providers.includes("google")) return "google";
  if (providers.includes("credential")) return "password";
  return providers.length > 0 ? "other" : "imported";
}

function parseActivityQuery(args: unknown) {
  const input = (args ?? {}) as Partial<ActivityQuery> & { online?: unknown };
  const period = TIME_INTERVALS.some((option) => option.value === input.period)
    ? (input.period as TimeInterval)
    : "last_week";
  return {
    period,
    limit: Math.min(Math.max(Math.trunc(Number(input.limit) || 10), 1), 50),
    offset: Math.max(Math.trunc(Number(input.offset) || 0), 0),
    full: input.details === "full",
    online: input.online === true,
  };
}

const providersOf = sql<
  string[]
>`ARRAY(SELECT ${accounts.providerId} FROM ${accounts} WHERE ${accounts.userId} = ${users.id} ORDER BY 1)`;

const emailField = (full: boolean) =>
  sql<string>`${full ? users.email : sql`split_part(${users.email}, '@', 1)`}`;

type UserFields = {
  userId: string;
  name: string;
  username: string;
  image: string | null;
  role: string;
  otherRoles: string[];
  email: string;
  department: string;
  emailVerified: boolean;
  providers: string[];
};

const userFields = (full: boolean) => ({
  userId: users.id,
  name: users.name,
  username: users.username,
  image: users.image,
  role: users.role,
  otherRoles: users.other_roles,
  email: emailField(full),
  department: users.department,
  emailVerified: users.emailVerified,
  providers: providersOf,
});

function toActivityUser(row: UserFields, full: boolean): ActivityUser {
  return {
    id: row.userId,
    name: row.name,
    username: row.username,
    image: row.image,
    role: row.role,
    otherRoles: row.otherRoles ?? [],
    emailLocal: full ? row.email.split("@")[0] : row.email,
    method: signUpMethod(row.providers ?? []),
  };
}

const toFullUser = (row: UserFields): ActivityUserFull => ({
  email: row.email,
  department: row.department,
  providers: row.providers ?? [],
  emailVerified: row.emailVerified,
});

const page = <T>(
  rows: T[],
  limit: number,
  offset: number
): ActivityPage<T> => ({
  rows: rows.slice(0, limit),
  nextOffset: rows.length > limit ? offset + limit : null,
});

const impersonator = alias(users, "impersonator");

async function querySignIns(
  where: ReturnType<typeof sql>,
  orderBy: typeof sessions.createdAt | typeof sessions.updatedAt,
  full: boolean,
  limit: number,
  offset: number
): Promise<SignInRow[]> {
  const rows = await db
    .select({
      id: sessions.id,
      createdAt: sessions.createdAt,
      updatedAt: sessions.updatedAt,
      expiresAt: sessions.expiresAt,
      userAgent: sessions.userAgent,
      ipAddress: sql<
        string | null
      >`${full ? sessions.ipAddress : sql`NULL::text`}`,
      impersonatedBy: sessions.impersonatedBy,
      impersonatorName: sql<
        string | null
      >`${full ? impersonator.name : sql`NULL::text`}`,
      ...userFields(full),
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .leftJoin(impersonator, eq(sessions.impersonatedBy, impersonator.id))
    .where(where)
    .orderBy(desc(orderBy), desc(sessions.id))
    .limit(limit)
    .offset(offset);

  const now = Date.now();
  return rows.map((row) => {
    const active = row.expiresAt.getTime() > now;
    return {
      id: row.id,
      createdAt: row.createdAt,
      lastActiveAt: row.updatedAt,
      ...parseUserAgent(row.userAgent),
      active,
      online: active && now - row.updatedAt.getTime() <= ONLINE_WINDOW_MS,
      impersonated: Boolean(row.impersonatedBy),
      user: toActivityUser(row, full),
      full: full
        ? {
            user: toFullUser(row),
            ipAddress: row.ipAddress || null,
            userAgent: row.userAgent,
            expiresAt: row.expiresAt,
            impersonatedBy: row.impersonatedBy
              ? (row.impersonatorName ?? "A deleted account")
              : null,
          }
        : null,
    };
  });
}

// Columns are UTC `timestamp`s; a Date param is sent in the host's zone and its offset dropped, so compare in SQL.
const UTC_NOW = sql.raw("(now() AT TIME ZONE 'UTC')");
const onlineWhere = () =>
  sql`${sessions.updatedAt} >= ${UTC_NOW} - interval '15 minutes' AND ${sessions.expiresAt} > ${UTC_NOW}`;

const since = (
  column: typeof sessions.createdAt | typeof users.createdAt,
  start: Date
) => sql`${column} >= ${start.toISOString()}::timestamp`;

/** Latest sign-ins (sessions) with who signed in. `online: true` ignores the period. */
const getRecentSignInsServerFn = createServerFn({ method: "POST" })
  .validator(parseActivityQuery)
  .handler(async ({ data }): Promise<ActivityPage<SignInRow>> => {
    await assertAdmin();
    const { current } = getDateRanges(data.period, new Date());
    const rows = await querySignIns(
      data.online ? onlineWhere() : since(sessions.createdAt, current.start),
      data.online ? sessions.updatedAt : sessions.createdAt,
      data.full,
      data.limit + 1,
      data.offset
    );
    return page(rows, data.limit, data.offset);
  });

export const getRecentSignIns = async (
  query: ActivityQuery & { online?: boolean }
) => {
  const result = await getRecentSignInsServerFn({ data: query });
  return result;
};

/** Latest accounts created in the period. */
const getRecentSignUpsServerFn = createServerFn({ method: "POST" })
  .validator(parseActivityQuery)
  .handler(async ({ data }): Promise<ActivityPage<SignUpRow>> => {
    await assertAdmin();
    const { current } = getDateRanges(data.period, new Date());
    const rows = await db
      .select({ createdAt: users.createdAt, ...userFields(data.full) })
      .from(users)
      .where(since(users.createdAt, current.start))
      .orderBy(desc(users.createdAt), desc(users.id))
      .limit(data.limit + 1)
      .offset(data.offset);
    return page(
      rows.map((row) => ({
        createdAt: row.createdAt,
        user: toActivityUser(row, data.full),
        full: data.full ? { user: toFullUser(row) } : null,
      })),
      data.limit,
      data.offset
    );
  });

export const getRecentSignUps = async (query: ActivityQuery) => {
  const result = await getRecentSignUpsServerFn({ data: query });
  return result;
};

const getOnlineNowServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ users: number; sessions: number }> => {
    await assertAdmin();
    const [row] = await db
      .select({
        users: sql<number>`COUNT(DISTINCT ${sessions.userId})::int`,
        sessions: sql<number>`COUNT(*)::int`,
      })
      .from(sessions)
      .where(onlineWhere());
    return { users: row?.users ?? 0, sessions: row?.sessions ?? 0 };
  }
);

/** Users with a session created or refreshed in the last 15 minutes and not expired. */
export const getOnlineNow = async () => {
  const result = await getOnlineNowServerFn();
  return result;
};

const getSignInMethodsServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<Record<SignUpMethod, number>> => {
    await assertAdmin();
    const result = await db.execute<{
      method: SignUpMethod;
      count: number;
    }>(sql`
      SELECT method, COUNT(*)::int AS count FROM (
        SELECT CASE
          WHEN 'google' = ANY(p) THEN 'google'
          WHEN 'credential' = ANY(p) THEN 'password'
          WHEN cardinality(p) > 0 THEN 'other'
          ELSE 'imported'
        END AS method
        FROM (SELECT ${providersOf} AS p FROM ${users}) AS per_user
      ) AS methods
      GROUP BY method
    `);
    const counts = { google: 0, password: 0, imported: 0, other: 0 };
    for (const row of result.rows) counts[row.method] = Number(row.count);
    return counts;
  }
);

/** Accounts by how they sign in; "imported" never linked a login. */
export const getSignInMethods = async () => {
  const result = await getSignInMethodsServerFn();
  return result;
};

export interface UserActivityDetail {
  user: ActivityUser & ActivityUserFull & { createdAt: Date };
  sessions: SignInRow[];
  totalSessions: number;
}

/** One user's facts and last 10 sessions for the dashboard drawer. */
const getUserActivityDetailServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => String((args as { userId?: unknown })?.userId))
  .handler(async ({ data: userId }): Promise<UserActivityDetail | null> => {
    await assertAdmin();
    const [[row], recent, [counted]] = await Promise.all([
      db
        .select({ createdAt: users.createdAt, ...userFields(true) })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1),
      querySignIns(
        sql`${sessions.userId} = ${userId}`,
        sessions.createdAt,
        true,
        10,
        0
      ),
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(sessions)
        .where(eq(sessions.userId, userId)),
    ]);
    if (!row) return null;
    return {
      user: {
        ...toActivityUser(row, true),
        ...toFullUser(row),
        createdAt: row.createdAt,
      },
      sessions: recent,
      totalSessions: counted?.count ?? 0,
    };
  });

export const getUserActivityDetail = async (userId: string) => {
  const result = await getUserActivityDetailServerFn({ data: { userId } });
  return result;
};
