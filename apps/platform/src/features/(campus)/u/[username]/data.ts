import { createServerFn } from "@tanstack/react-start";
import { and, count, desc, eq, inArray, or, sql } from "drizzle-orm";
import {
  type AnnouncementTypeWithId,
  liveAnnouncement,
} from "~/actions/content.rows";
import { getSession } from "~/auth/server";
import { getAcademicYear, isValidRollNumber } from "~/constants";
import { toHostelId } from "~/constants/hostel_n_outpass";
import { db } from "~/db/connect";
import {
  announcements,
  articles,
  hostels,
  results,
  spacePosts,
  spaces,
} from "~/db/schema";
import { users } from "~/db/schema/auth-schema";
import { canUseSpaces } from "~/lib/spaces/access";

// Decision (product): a profile lists signed work (notices to everyone, articles) plus alias posts
// only if the person opted in; anonymous posts never appear, and only Spaces members can read them.
export const PROFILE_TABS = [
  { value: "announcements", label: "Notices" },
  { value: "articles", label: "Articles" },
  { value: "spaces", label: "Spaces" },
] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number]["value"];

export const PAGE_SIZE: Record<ProfileTab, number> = {
  announcements: 10,
  articles: 10,
  spaces: 10,
};

const HANDLE = /^[A-Za-z0-9_.-]{1,64}$/;
export function parseTab(value?: string): ProfileTab {
  return PROFILE_TABS.some((t) => t.value === value)
    ? (value as ProfileTab)
    : "announcements";
}

export function parsePage(value?: string) {
  const page = Number(value);
  return Number.isInteger(page) && page > 1 ? Math.min(page, 1000) : 1;
}

/** Returns null for anything that cannot be a username or legacy user id. */
export function parseHandle(raw: string) {
  let handle = raw;
  try {
    handle = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return HANDLE.test(handle) ? handle : null;
}

function toTitleCase(value: string) {
  return value
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/(^|\s)\S/g, (c) => c.toUpperCase())
    .trim();
}

/** Server-only shape: `id` is for queries and must not be passed to client components. */
export type Profile = {
  id: string;
  name: string;
  username: string;
  image: string | null;
  department: string;
  roles: string[];
  primaryRole: string;
  joinedAt: string;
  classOf: string | null;
};

const getProfileServerFn = createServerFn({ method: "POST" })
  .validator((args: [string]) => args)
  .handler(async ({ data: [handle] }): Promise<Profile | null> => {
    const [row] = await db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        image: users.image,
        department: users.department,
        roles: users.other_roles,
        createdAt: users.createdAt,
      })
      .from(users)
      // Matching the id keeps old /u/<id> links working; the page redirects them.
      .where(or(eq(users.username, handle), eq(users.id, handle)))
      .limit(1);
    if (!row) return null;
    const isStudent =
      row.roles.includes("student") && isValidRollNumber(row.username);
    return {
      id: row.id,
      name: toTitleCase(row.name),
      username: row.username,
      image: row.image,
      department: row.department,
      roles: row.roles.map(toTitleCase),
      // Same dashboard segment the profile dropdown links to.
      primaryRole: row.roles[0] ?? "student",
      joinedAt: row.createdAt.toISOString(),
      classOf: isStudent ? getAcademicYear(row.username).end : null,
    };
  });

export const getProfile = async (handle: string) => {
  const result = await getProfileServerFn({ data: [handle] });
  return result;
};

const getViewerServerFn = createServerFn({ method: "POST" }).handler(
  async () => {
    return getSession();
  }
);

export const getViewer = async () => {
  const result = await getViewerServerFn();
  return result;
};

export type PrivateDetails = {
  email: string;
  otherEmails: string[];
  gender: string;
  hostel: string | null;
};

/** Owner and admin only; checked here because a server function is a public endpoint. */
const getPrivateDetailsServerFn = createServerFn({ method: "POST" })
  .validator((args: [string]) => args)
  .handler(async ({ data: [userId] }): Promise<PrivateDetails | null> => {
    const session = await getSession();
    const viewer = session?.user;
    if (!viewer || (viewer.id !== userId && viewer.role !== "admin")) {
      return null;
    }

    const [row] = await db
      .select({
        email: users.email,
        otherEmails: users.other_emails,
        gender: users.gender,
        hostelId: users.hostelId,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!row) return null;

    let hostel: string | null = null;
    const hostelId = toHostelId(row.hostelId);
    if (hostelId) {
      try {
        const [doc] = await db
          .select({ name: hostels.name })
          .from(hostels)
          .where(eq(hostels.id, hostelId))
          .limit(1);
        hostel = doc?.name ?? null;
      } catch (err) {
        console.error("[profile] hostel lookup failed", err);
      }
    }
    return {
      email: row.email,
      otherEmails: row.otherEmails,
      gender: toTitleCase(row.gender.replace("not_specified", "not set")),
      hostel,
    };
  });

export const getPrivateDetails = async (userId: string) => {
  const result = await getPrivateDetailsServerFn({ data: [userId] });
  return result;
};

/** Roll number as stored on the public result record, or null when there is none. */
const getResultRollNoServerFn = createServerFn({ method: "POST" })
  .validator((args: [string]) => args)
  .handler(async ({ data: [username] }) => {
    if (!isValidRollNumber(username)) return null;
    try {
      const [doc] = await db
        .select({ rollNo: results.rollNo })
        .from(results)
        .where(
          inArray(results.rollNo, [
            username.toLowerCase(),
            username.toUpperCase(),
          ])
        )
        .limit(1);
      return doc?.rollNo ?? null;
    } catch (err) {
      console.error("[profile] result lookup failed", err);
      return null;
    }
  });

export const getResultRollNo = async (username: string) => {
  const result = await getResultRollNoServerFn({ data: [username] });
  return result;
};

// Targeted notices (a hostel, a year) stay off the public profile so they don't leak past their audience.
const liveAnnouncements = (userId: string) =>
  and(
    eq(announcements.createdById, userId),
    liveAnnouncement,
    sql`cardinality(${announcements.audienceDepartments}) = 0`,
    sql`cardinality(${announcements.audienceYears}) = 0`,
    sql`cardinality(${announcements.audienceHostels}) = 0`,
    sql`cardinality(${announcements.audienceRoles}) = 0`
  );

const sharedAliasPosts = (userId: string) =>
  and(
    eq(spacePosts.authorId, userId),
    eq(spacePosts.identity, "alias"),
    eq(spacePosts.hidden, false),
    eq(spaces.archived, false),
    sql`exists (select 1 from ${users} where ${users.id} = ${userId} and ${users.showSpacesOnProfile})`
  );

const publishedBy = (userId: string) =>
  and(eq(articles.authorId, userId), eq(articles.status, "published"));

/** Per-tab totals; a null entry means that count could not be read. */
const getActivityCountsServerFn = createServerFn({ method: "POST" })
  .validator((args: [Profile]) => args)
  .handler(
    async ({ data: [profile] }): Promise<Record<ProfileTab, number | null>> => {
      const [announcementCount, articleCount, spacesCount] =
        await Promise.allSettled([
          db
            .select({ total: count() })
            .from(announcements)
            .where(liveAnnouncements(profile.id)),
          db
            .select({ total: count() })
            .from(articles)
            .where(publishedBy(profile.id)),
          db
            .select({ total: count() })
            .from(spacePosts)
            .innerJoin(spaces, eq(spaces.id, spacePosts.spaceId))
            .where(sharedAliasPosts(profile.id)),
        ]);
      const value = (r: PromiseSettledResult<{ total: number }[]>) => {
        if (r.status === "fulfilled") return r.value[0]?.total ?? 0;
        console.error("[profile] activity count failed", r.reason);
        return null;
      };
      return {
        announcements: value(announcementCount),
        articles: value(articleCount),
        spaces: value(spacesCount),
      };
    }
  );

export const getActivityCounts = async (profile: Profile) => {
  const result = await getActivityCountsServerFn({ data: [profile] });
  return result;
};

const skip = (tab: ProfileTab, page: number) => (page - 1) * PAGE_SIZE[tab];

const getUserAnnouncementsServerFn = createServerFn({ method: "POST" })
  .validator((args: [string, number]) => args)
  .handler(async ({ data: [userId, page] }) => {
    const rows = await db
      .select({
        _id: announcements.id,
        title: announcements.title,
        content: announcements.content,
        relatedFor: announcements.relatedFor,
        createdAt: announcements.createdAt,
        expiresAt: announcements.expiresAt,
      })
      .from(announcements)
      .where(liveAnnouncements(userId))
      .orderBy(desc(announcements.createdAt))
      .offset(skip("announcements", page))
      .limit(PAGE_SIZE.announcements);
    return rows.map(
      (
        row
      ): Pick<
        AnnouncementTypeWithId,
        "_id" | "title" | "content" | "relatedFor" | "createdAt"
      > & { expiresAt?: string } => ({
        ...row,
        relatedFor: row.relatedFor as AnnouncementTypeWithId["relatedFor"],
        expiresAt: row.expiresAt.toISOString(),
      })
    );
  });

export const getUserAnnouncements = async (userId: string, page: number) => {
  const result = await getUserAnnouncementsServerFn({ data: [userId, page] });
  return result;
};

export type ProfileArticle = {
  slug: string;
  title: string;
  description: string;
  publishedAt: string | null;
};

const getUserArticlesServerFn = createServerFn({ method: "POST" })
  .validator((args: [string, number]) => args)
  .handler(async ({ data: [userId, page] }): Promise<ProfileArticle[]> => {
    const rows = await db
      .select({
        slug: articles.slug,
        title: articles.title,
        description: articles.description,
        publishedAt: articles.publishedAt,
      })
      .from(articles)
      .where(publishedBy(userId))
      .orderBy(desc(articles.publishedAt))
      .offset(skip("articles", page))
      .limit(PAGE_SIZE.articles);
    return rows.map((r) => ({
      ...r,
      publishedAt: r.publishedAt?.toISOString() ?? null,
    }));
  });

export const getUserArticles = async (userId: string, page: number) =>
  getUserArticlesServerFn({ data: [userId, page] });

export type ProfileSpacePost = {
  id: string;
  title: string;
  kind: "text" | "poll";
  alias: string | null;
  space: { slug: string; name: string };
  score: number;
  comments: number;
  createdAt: string;
};

/** Null when the viewer can't use Spaces: posts stay as private as Spaces itself. */
const getUserSpacePostsServerFn = createServerFn({ method: "POST" })
  .validator((args: [string, number]) => args)
  .handler(
    async ({ data: [userId, page] }): Promise<ProfileSpacePost[] | null> => {
      const session = await getSession();
      if (!session || !canUseSpaces(session.user)) return null;
      const rows = await db
        .select({
          id: spacePosts.id,
          title: spacePosts.title,
          kind: spacePosts.kind,
          alias: spacePosts.aliasName,
          slug: spaces.slug,
          spaceName: spaces.name,
          score: spacePosts.score,
          comments: spacePosts.commentCount,
          createdAt: spacePosts.createdAt,
        })
        .from(spacePosts)
        .innerJoin(spaces, eq(spaces.id, spacePosts.spaceId))
        .where(sharedAliasPosts(userId))
        .orderBy(desc(spacePosts.createdAt))
        .offset(skip("spaces", page))
        .limit(PAGE_SIZE.spaces);
      return rows.map((r) => ({
        id: r.id,
        title: r.title,
        kind: r.kind,
        alias: r.alias,
        space: { slug: r.slug, name: r.spaceName },
        score: r.score,
        comments: r.comments,
        createdAt: r.createdAt.toISOString(),
      }));
    }
  );

export const getUserSpacePosts = async (userId: string, page: number) =>
  getUserSpacePostsServerFn({ data: [userId, page] });
