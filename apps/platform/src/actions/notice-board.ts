import { createServerFn } from "@tanstack/react-start";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type { SessionUser } from "~/auth";
import { getCurrentSession } from "~/auth/guards";
import { isAdminLike } from "~/auth/roles";
import { db } from "~/db/connect";
import { announcementReads, announcements, hostels, users } from "~/db/schema";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import { type AlertItem, clampSince } from "~/lib/alerts/types";
import { posterKind, posterRoleLabel, studyYear } from "~/lib/notices/rules";
import { type NoticeInput, noticeInputSchema } from "~/lib/notices/schema";
import { consumeRateLimit } from "~/lib/rate-limit";
import { excerpt, renderSpaceText } from "~/lib/spaces/render";

export type NoticeAudience = {
  departments: string[];
  years: number[];
  hostels: { id: string; name: string }[];
  roles: string[];
};

export type NoticeCard = {
  id: string;
  title: string;
  excerpt: string;
  category: string;
  urgency: "normal" | "important" | "urgent";
  pinned: boolean;
  createdAt: string;
  expiresAt: string;
  author: { name: string; username: string; role: string | null };
  audience: NoticeAudience;
  unread: boolean;
  mine: boolean;
  /** Only for the author and admins. */
  seenBy: number | null;
};

export type NoticeDetail = NoticeCard & {
  html: string;
  content: string;
  canManage: boolean;
};

export type NoticeViewer = {
  kind: "staff" | "cr" | null;
  isAdmin: boolean;
  department: string;
  year: number | null;
};

// Spelled out: `ReturnType<typeof requireViewer>` counts as a use, so the client build kept
// requireViewer and pulled ~/auth/guards (and better-auth) into the browser.
type Viewer = {
  user: SessionUser;
  isAdmin: boolean;
  kind: "staff" | "cr" | null;
  year: number | null;
};

async function requireViewer(): Promise<Viewer> {
  const session = await getCurrentSession();
  if (!session) throw new UserFacingError("Sign in to see the notice board");
  const user = session.user;
  return {
    user,
    isAdmin: isAdminLike(user),
    kind: posterKind(user),
    year: studyYear(user.username),
  };
}

/** What a reader may see: everyone-notices, notices whose every non-empty list matches them, their own. */
function visibleTo(v: Viewer): SQL | undefined {
  if (v.isAdmin) return undefined;
  const roles = [v.user.role, ...(v.user.other_roles ?? [])].filter(
    Boolean
  ) as string[];
  const rolesArray = sql`array[${sql.join(
    roles.map((r) => sql`${r}`),
    sql`, `
  )}]::text[]`;
  return or(
    eq(announcements.createdById, v.user.id),
    and(
      sql`(cardinality(${announcements.audienceDepartments}) = 0 or ${v.user.department} = any(${announcements.audienceDepartments}))`,
      v.year === null
        ? sql`cardinality(${announcements.audienceYears}) = 0`
        : sql`(cardinality(${announcements.audienceYears}) = 0 or ${v.year} = any(${announcements.audienceYears}))`,
      v.user.hostelId
        ? sql`(cardinality(${announcements.audienceHostels}) = 0 or ${v.user.hostelId} = any(${announcements.audienceHostels}))`
        : sql`cardinality(${announcements.audienceHostels}) = 0`,
      sql`(cardinality(${announcements.audienceRoles}) = 0 or ${announcements.audienceRoles} && ${rolesArray})`
    )
  );
}

const live = sql`${announcements.expiresAt} > now()`;

type Row = typeof announcements.$inferSelect;

async function shape(rows: Row[], v: Viewer): Promise<NoticeCard[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const hostelIds = [...new Set(rows.flatMap((r) => r.audienceHostels))];
  const [reads, seen, hostelRows] = await Promise.all([
    db
      .select({ id: announcementReads.announcementId })
      .from(announcementReads)
      .where(
        and(
          eq(announcementReads.userId, v.user.id),
          inArray(announcementReads.announcementId, ids)
        )
      ),
    db
      .select({
        id: announcementReads.announcementId,
        n: sql<number>`count(*)::int`,
      })
      .from(announcementReads)
      .where(inArray(announcementReads.announcementId, ids))
      .groupBy(announcementReads.announcementId),
    hostelIds.length
      ? db
          .select({ id: hostels.id, name: hostels.name })
          .from(hostels)
          .where(inArray(hostels.id, hostelIds))
      : Promise.resolve([]),
  ]);
  const read = new Set(reads.map((r) => r.id));
  const seenCount = new Map(seen.map((s) => [s.id, s.n]));
  const hostelName = new Map(hostelRows.map((h) => [h.id, h.name]));
  return rows.map((r) => {
    const mine = r.createdById === v.user.id;
    return {
      id: r.id,
      title: r.title,
      excerpt: excerpt(r.content, 220),
      category: r.relatedFor,
      urgency: r.urgency,
      pinned: r.pinned,
      createdAt: r.createdAt.toISOString(),
      expiresAt: r.expiresAt.toISOString(),
      author: {
        name: r.createdByName,
        username: r.createdByUsername,
        role: r.createdByRole,
      },
      audience: {
        departments: r.audienceDepartments,
        years: r.audienceYears,
        hostels: r.audienceHostels.map((id) => ({
          id,
          name: hostelName.get(id) ?? "A hostel",
        })),
        roles: r.audienceRoles,
      },
      unread: !read.has(r.id) && !mine,
      mine,
      seenBy: mine || v.isAdmin ? (seenCount.get(r.id) ?? 0) : null,
    };
  });
}

// --- Reads ---

export const getNoticeViewerFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<NoticeViewer> => {
    const v = await requireViewer();
    return {
      kind: v.kind,
      isAdmin: v.isAdmin,
      department: v.user.department,
      year: v.year,
    };
  }
);

export const listNoticesFn = createServerFn({ method: "GET" })
  .validator((input: { category?: string; unread?: boolean }) => input)
  .handler(
    async ({
      data,
    }): Promise<{ notices: NoticeCard[]; unreadCount: number }> => {
      const v = await requireViewer();
      const rows = await db
        .select()
        .from(announcements)
        .where(and(live, visibleTo(v)))
        .orderBy(desc(announcements.pinned), desc(announcements.createdAt))
        .limit(200);
      const all = await shape(rows, v);
      const unreadCount = all.filter((n) => n.unread).length;
      const notices = all.filter(
        (n) =>
          (!data.category || n.category === data.category) &&
          (!data.unread || n.unread)
      );
      return { notices, unreadCount };
    }
  );

export const getNoticeFn = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(async ({ data: id }): Promise<NoticeDetail | null> => {
    const v = await requireViewer();
    const [row] = await db
      .select()
      .from(announcements)
      .where(and(eq(announcements.id, id), live, visibleTo(v)))
      .limit(1);
    if (!row) return null;
    // Opening a notice marks it read.
    await db
      .insert(announcementReads)
      .values({ announcementId: id, userId: v.user.id })
      .onConflictDoNothing();
    const [card] = await shape([row], v);
    return {
      ...card,
      unread: false,
      html: renderSpaceText(row.content),
      content: row.content,
      canManage: card.mine || v.isAdmin,
    };
  });

export const markAllNoticesReadFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<ActionResult<true>> =>
    runAction("Couldn't mark notices as read", async () => {
      const v = await requireViewer();
      const rows = await db
        .select({ id: announcements.id })
        .from(announcements)
        .where(and(live, visibleTo(v)));
      if (rows.length) {
        await db
          .insert(announcementReads)
          .values(
            rows.map((r) => ({ announcementId: r.id, userId: v.user.id }))
          )
          .onConflictDoNothing();
      }
      return true as const;
    })
);

export const listNoticeHostelsFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ id: string; name: string }[]> => {
    await requireViewer();
    return db
      .select({ id: hostels.id, name: hostels.name })
      .from(hostels)
      .orderBy(asc(hostels.name));
  }
);

/** How many accounts an audience reaches, for the composer. ~1k users, so filtered in memory. */
export const noticeReachFn = createServerFn({ method: "POST" })
  .validator(
    (input: {
      departments: string[];
      years: number[];
      hostels: string[];
      roles: string[];
    }) => input
  )
  .handler(async ({ data }): Promise<number> => {
    const v = await requireViewer();
    if (!v.kind) return 0;
    const rows = await db
      .select({
        username: users.username,
        department: users.department,
        hostelId: users.hostelId,
        role: users.role,
        otherRoles: users.other_roles,
      })
      .from(users);
    return rows.filter((u) => {
      if (data.departments.length && !data.departments.includes(u.department))
        return false;
      if (data.years.length) {
        const year = studyYear(u.username);
        if (year === null || !data.years.includes(year)) return false;
      }
      if (
        data.hostels.length &&
        (!u.hostelId || !data.hostels.includes(u.hostelId))
      )
        return false;
      if (
        data.roles.length &&
        ![u.role, ...u.otherRoles].some((r) => data.roles.includes(r))
      )
        return false;
      return true;
    }).length;
  });

/** Notices for the viewer posted since `since`, for desktop notifications. */
export const getNoticeAlertsFn = createServerFn({ method: "GET" })
  .validator((since: string) => since)
  .handler(async ({ data: since }): Promise<AlertItem[]> => {
    const session = await getCurrentSession();
    if (!session) return [];
    const v = await requireViewer();
    const rows = await db
      .select({
        id: announcements.id,
        title: announcements.title,
        urgency: announcements.urgency,
        author: announcements.createdByName,
        createdAt: announcements.createdAt,
      })
      .from(announcements)
      .where(
        and(
          live,
          visibleTo(v),
          gt(announcements.createdAt, clampSince(since)),
          sql`${announcements.createdById} <> ${v.user.id}`
        )
      )
      .orderBy(desc(announcements.createdAt))
      .limit(5);
    return rows.map((r) => ({
      id: `notice-${r.id}`,
      title: r.urgency === "urgent" ? `Urgent: ${r.title}` : r.title,
      body: `New notice from ${r.author}`,
      url: `/notice-board/${r.id}`,
      at: r.createdAt.toISOString(),
    }));
  });

// --- Writes ---

export const saveNoticeFn = createServerFn({ method: "POST" })
  .validator((input: { id: string | null; values: NoticeInput }) => input)
  .handler(
    async ({ data }): Promise<ActionResult<{ id: string }>> =>
      runAction("Couldn't publish the notice", async () => {
        const v = await requireViewer();
        if (!v.kind)
          throw new UserFacingError("Only staff and CRs can post notices");
        const limit = await consumeRateLimit({
          key: `notices:write:${v.user.id}`,
          max: 20,
          windowSeconds: 60 * 60,
        });
        if (!limit.allowed)
          throw new UserFacingError(
            "Too many notices in a short time. Try later."
          );
        const parsed = noticeInputSchema.safeParse(data.values);
        if (!parsed.success) {
          throw new UserFacingError(
            parsed.error.issues[0]?.message ?? "Check the notice"
          );
        }
        const input = parsed.data;
        // A CR's audience is their own department and year, whatever the form sent.
        const audience =
          v.kind === "cr" && !v.isAdmin
            ? {
                audienceDepartments: [v.user.department],
                audienceYears: v.year ? [v.year] : [],
                audienceHostels: [],
                audienceRoles: [],
              }
            : {
                audienceDepartments: input.audienceDepartments,
                audienceYears: input.audienceYears,
                audienceHostels: input.audienceHostels,
                audienceRoles: input.audienceRoles,
              };
        const values = {
          title: input.title,
          content: input.content,
          relatedFor: input.relatedFor,
          urgency: input.urgency,
          pinned: v.isAdmin ? input.pinned : false,
          expiresAt: new Date(Date.now() + input.expiresInDays * 86_400_000),
          ...audience,
        };
        if (data.id) {
          const [existing] = await db
            .select({ createdById: announcements.createdById })
            .from(announcements)
            .where(eq(announcements.id, data.id))
            .limit(1);
          if (!existing) throw new UserFacingError("Notice not found");
          if (existing.createdById !== v.user.id && !v.isAdmin) {
            throw new UserFacingError("You can only edit your own notices");
          }
          await db
            .update(announcements)
            .set({ ...values, updatedAt: new Date() })
            .where(eq(announcements.id, data.id));
          return { id: data.id };
        }
        const [row] = await db
          .insert(announcements)
          .values({
            ...values,
            createdById: v.user.id,
            createdByName: v.user.name,
            createdByUsername: v.user.username,
            createdByRole: posterRoleLabel(v.user),
          })
          .returning({ id: announcements.id });
        return { id: row.id };
      })
  );

export const deleteNoticeFn = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(
    async ({ data: id }): Promise<ActionResult<true>> =>
      runAction("Couldn't delete the notice", async () => {
        const v = await requireViewer();
        const [existing] = await db
          .select({ createdById: announcements.createdById })
          .from(announcements)
          .where(eq(announcements.id, id))
          .limit(1);
        if (!existing) throw new UserFacingError("Notice not found");
        if (existing.createdById !== v.user.id && !v.isAdmin) {
          throw new UserFacingError("You can only delete your own notices");
        }
        await db.delete(announcements).where(eq(announcements.id, id));
        return true as const;
      })
  );
