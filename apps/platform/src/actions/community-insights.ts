import { createServerFn } from "@tanstack/react-start";
import { and, count, desc, eq, gt, sql } from "drizzle-orm";
import { getCurrentSession } from "~/auth/guards";
import { isAdminLike } from "~/auth/roles";
import { db } from "~/db/connect";
import {
  announcementReads,
  announcements,
  spaceComments,
  spacePosts,
  spaces,
  spaceVotes,
} from "~/db/schema";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";

const DAY = 86_400_000;
const since = (days: number) => new Date(Date.now() - days * DAY);

async function requireAdmin(): Promise<void> {
  const session = await getCurrentSession();
  if (!session || !isAdminLike(session.user)) {
    throw new UserFacingError("Only admins can see this");
  }
}

/** Daily counts for the last `days` days, oldest first, with empty days as 0. */
function series(rows: { day: string; n: number }[], days: number): number[] {
  const byDay = new Map(rows.map((r) => [r.day, Number(r.n)]));
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(Date.now() - (days - 1 - i) * DAY)
      .toISOString()
      .slice(0, 10);
    return byDay.get(day) ?? 0;
  });
}

const dayOf = (column: unknown) =>
  sql<string>`to_char(date_trunc('day', ${column} at time zone 'UTC'), 'YYYY-MM-DD')`;

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const pctChange = (now: number, before: number) =>
  before === 0 ? null : Math.round(((now - before) / before) * 100);

export type Metric = {
  /** Last 7 days. */
  value: number;
  /** Percent change vs the 7 days before, null when there's nothing to compare. */
  change: number | null;
  /** Daily values over 14 days, oldest first. */
  trend: number[];
};

function metric(trend: number[]): Metric {
  const last = sum(trend.slice(-7));
  return {
    value: last,
    change: pctChange(last, sum(trend.slice(0, 7))),
    trend,
  };
}

export type SpacesInsights = {
  posts: Metric;
  comments: Metric;
  votes: Metric;
  /** Distinct people who posted or commented in the last 7 days. */
  activePeople: number;
  topSpaces: { name: string; slug: string; posts: number; comments: number }[];
  topThreads: {
    id: string;
    title: string;
    space: string;
    spaceSlug: string;
    score: number;
    comments: number;
  }[];
  /** Posts and comments in the last 30 days, by identity. */
  identity: { alias: number; anonymous: number };
};

export const spacesInsightsFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<SpacesInsights> => {
    await requireAdmin();
    const from14 = since(14);
    const from30 = since(30);
    const daily = <
      T extends typeof spacePosts | typeof spaceComments | typeof spaceVotes,
    >(
      table: T
    ) =>
      db
        .select({ day: dayOf(table.createdAt), n: count() })
        .from(table as typeof spacePosts)
        .where(gt(table.createdAt, from14))
        .groupBy(sql`1`);

    const [
      posts,
      comments,
      votes,
      posters,
      commenters,
      top,
      threads,
      idPosts,
      idComments,
    ] = await Promise.all([
      daily(spacePosts),
      daily(spaceComments),
      daily(spaceVotes),
      db
        .selectDistinct({ id: spacePosts.authorId })
        .from(spacePosts)
        .where(gt(spacePosts.createdAt, since(7))),
      db
        .selectDistinct({ id: spaceComments.authorId })
        .from(spaceComments)
        .where(gt(spaceComments.createdAt, since(7))),
      db
        .select({
          name: spaces.name,
          slug: spaces.slug,
          posts: count(spacePosts.id),
          comments: sql<number>`coalesce(sum(${spacePosts.commentCount}), 0)::int`,
        })
        .from(spaces)
        .innerJoin(
          spacePosts,
          and(
            eq(spacePosts.spaceId, spaces.id),
            gt(spacePosts.createdAt, from30)
          )
        )
        .groupBy(spaces.id)
        .orderBy(desc(count(spacePosts.id)))
        .limit(5),
      db
        .select({
          id: spacePosts.id,
          title: spacePosts.title,
          space: spaces.name,
          spaceSlug: spaces.slug,
          score: spacePosts.score,
          comments: spacePosts.commentCount,
        })
        .from(spacePosts)
        .innerJoin(spaces, eq(spaces.id, spacePosts.spaceId))
        .where(
          and(gt(spacePosts.createdAt, since(7)), eq(spacePosts.hidden, false))
        )
        .orderBy(
          desc(sql`${spacePosts.score} + ${spacePosts.commentCount} * 2`)
        )
        .limit(5),
      db
        .select({ identity: spacePosts.identity, n: count() })
        .from(spacePosts)
        .where(gt(spacePosts.createdAt, from30))
        .groupBy(spacePosts.identity),
      db
        .select({ identity: spaceComments.identity, n: count() })
        .from(spaceComments)
        .where(gt(spaceComments.createdAt, from30))
        .groupBy(spaceComments.identity),
    ]);

    const identity = { alias: 0, anonymous: 0 };
    for (const row of [...idPosts, ...idComments])
      identity[row.identity] += row.n;
    return {
      posts: metric(series(posts, 14)),
      comments: metric(series(comments, 14)),
      votes: metric(series(votes, 14)),
      activePeople: new Set([...posters, ...commenters].map((r) => r.id)).size,
      topSpaces: top,
      topThreads: threads,
      identity,
    };
  }
);

export type AdminNotice = {
  id: string;
  title: string;
  category: string;
  urgency: "normal" | "important" | "urgent";
  pinned: boolean;
  author: string;
  role: string | null;
  createdAt: string;
  expiresAt: string;
  live: boolean;
  reads: number;
  targeted: boolean;
};

export type NoticeInsights = {
  live: number;
  /** Notices posted, per day over 14 days. */
  posted: Metric;
  /** Notice opens, per day over 14 days. */
  reads: Metric;
  /** Average readers per notice posted in the last 30 days. */
  avgReaders: number | null;
  byCategory: { category: string; n: number }[];
  byRole: { role: string; n: number }[];
  notices: AdminNotice[];
};

export const noticeInsightsFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<NoticeInsights> => {
    await requireAdmin();
    const from14 = since(14);
    const from90 = since(90);
    const readCount = sql<number>`(select count(*)::int from ${announcementReads} where ${announcementReads.announcementId} = ${announcements.id})`;
    const [[live], posted, reads, avg, byCategory, byRole, rows] =
      await Promise.all([
        db
          .select({ n: count() })
          .from(announcements)
          .where(gt(announcements.expiresAt, new Date())),
        db
          .select({ day: dayOf(announcements.createdAt), n: count() })
          .from(announcements)
          .where(gt(announcements.createdAt, from14))
          .groupBy(sql`1`),
        db
          .select({ day: dayOf(announcementReads.readAt), n: count() })
          .from(announcementReads)
          .where(gt(announcementReads.readAt, from14))
          .groupBy(sql`1`),
        db
          .select({ avg: sql<number | null>`avg(${readCount})::float` })
          .from(announcements)
          .where(gt(announcements.createdAt, since(30))),
        db
          .select({ category: announcements.relatedFor, n: count() })
          .from(announcements)
          .where(gt(announcements.createdAt, from90))
          .groupBy(announcements.relatedFor)
          .orderBy(desc(count())),
        db
          .select({
            role: sql<string>`coalesce(${announcements.createdByRole}, 'Staff')`,
            n: count(),
          })
          .from(announcements)
          .where(gt(announcements.createdAt, from90))
          .groupBy(sql`1`)
          .orderBy(desc(count())),
        db
          .select({
            id: announcements.id,
            title: announcements.title,
            category: announcements.relatedFor,
            urgency: announcements.urgency,
            pinned: announcements.pinned,
            author: announcements.createdByName,
            role: announcements.createdByRole,
            createdAt: announcements.createdAt,
            expiresAt: announcements.expiresAt,
            reads: readCount,
            targeted: sql<boolean>`(cardinality(${announcements.audienceDepartments}) + cardinality(${announcements.audienceYears}) + cardinality(${announcements.audienceHostels}) + cardinality(${announcements.audienceRoles})) > 0`,
          })
          .from(announcements)
          .orderBy(desc(announcements.createdAt))
          .limit(100),
      ]);
    const now = Date.now();
    return {
      live: live?.n ?? 0,
      posted: metric(series(posted, 14)),
      reads: metric(series(reads, 14)),
      avgReaders: avg[0]?.avg == null ? null : Math.round(avg[0].avg),
      byCategory,
      byRole,
      notices: rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        expiresAt: r.expiresAt.toISOString(),
        live: r.expiresAt.getTime() > now,
      })),
    };
  }
);

export type NoticeAdminAction = "pin" | "unpin" | "expire" | "extend";

export const adminNoticeActionFn = createServerFn({ method: "POST" })
  .validator((input: { id: string; action: NoticeAdminAction }) => input)
  .handler(
    async ({ data }): Promise<ActionResult<true>> =>
      runAction("Couldn't update the notice", async () => {
        await requireAdmin();
        const set =
          data.action === "pin" || data.action === "unpin"
            ? { pinned: data.action === "pin" }
            : data.action === "expire"
              ? { expiresAt: new Date(), pinned: false }
              : {
                  // Extending an expired notice brings it back for a week from now.
                  expiresAt: sql`greatest(${announcements.expiresAt}, now()) + interval '7 days'`,
                };
        await db
          .update(announcements)
          .set({ ...set, updatedAt: new Date() })
          .where(eq(announcements.id, data.id));
        return true as const;
      })
  );
