import { createServerFn } from "@tanstack/react-start";
import { and, count, desc, eq, inArray, or } from "drizzle-orm";
import { getSession } from "~/auth/server";
import { getAcademicYear, isValidRollNumber } from "~/constants";
import { toHostelId } from "~/constants/hostel_n_outpass";
import {
  type AnnouncementTypeWithId,
  liveAnnouncement,
  postListColumns,
  readablePoll,
  toPollsWithVotes,
  toPostsWithReactions,
} from "~/actions/content.rows";
import { db } from "~/db/connect";
import {
  announcements,
  communityPosts,
  hostels,
  polls,
  results,
} from "~/db/schema";
import { users } from "~/db/schema/auth-schema";

export const PROFILE_TABS = [
  { value: "posts", label: "Posts" },
  { value: "polls", label: "Polls" },
  { value: "announcements", label: "Announcements" },
] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number]["value"];

export const PAGE_SIZE: Record<ProfileTab, number> = {
  posts: 10,
  polls: 8,
  announcements: 10,
};

const HANDLE = /^[A-Za-z0-9_.-]{1,64}$/;
export function parseTab(value?: string): ProfileTab {
  return PROFILE_TABS.some((t) => t.value === value)
    ? (value as ProfileTab)
    : "posts";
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

const liveAnnouncements = (userId: string) =>
  and(eq(announcements.createdById, userId), liveAnnouncement);

/** Per-tab totals; a null entry means that count could not be read. */
const getActivityCountsServerFn = createServerFn({ method: "POST" })
  .validator((args: [Profile]) => args)
  .handler(
    async ({ data: [profile] }): Promise<Record<ProfileTab, number | null>> => {
      const [postCount, pollCount, announcementCount] =
        await Promise.allSettled([
          db
            .select({ total: count() })
            .from(communityPosts)
            .where(eq(communityPosts.authorId, profile.id)),
          // Polls store the author's username, not their id.
          db
            .select({ total: count() })
            .from(polls)
            .where(and(eq(polls.createdBy, profile.username), readablePoll)),
          db
            .select({ total: count() })
            .from(announcements)
            .where(liveAnnouncements(profile.id)),
        ]);
      const value = (r: PromiseSettledResult<{ total: number }[]>) => {
        if (r.status === "fulfilled") return r.value[0]?.total ?? 0;
        console.error("[profile] activity count failed", r.reason);
        return null;
      };
      return {
        posts: value(postCount),
        polls: value(pollCount),
        announcements: value(announcementCount),
      };
    }
  );

export const getActivityCounts = async (profile: Profile) => {
  const result = await getActivityCountsServerFn({ data: [profile] });
  return result;
};

const skip = (tab: ProfileTab, page: number) => (page - 1) * PAGE_SIZE[tab];

const getUserPostsServerFn = createServerFn({ method: "POST" })
  .validator((args: [string, number]) => args)
  .handler(async ({ data: [userId, page] }) => {
    const rows = await db
      .select(postListColumns)
      .from(communityPosts)
      .where(eq(communityPosts.authorId, userId))
      .orderBy(desc(communityPosts.createdAt))
      .offset(skip("posts", page))
      .limit(PAGE_SIZE.posts);
    return toPostsWithReactions(rows);
  });

export const getUserPosts = async (userId: string, page: number) => {
  const result = await getUserPostsServerFn({ data: [userId, page] });
  return result;
};

const getUserPollsServerFn = createServerFn({ method: "POST" })
  .validator((args: [string, number]) => args)
  .handler(async ({ data: [username, page] }) => {
    const rows = await db
      .select()
      .from(polls)
      .where(and(eq(polls.createdBy, username), readablePoll))
      .orderBy(desc(polls.createdAt))
      .offset(skip("polls", page))
      .limit(PAGE_SIZE.polls);
    return toPollsWithVotes(rows);
  });

export const getUserPolls = async (username: string, page: number) => {
  const result = await getUserPollsServerFn({ data: [username, page] });
  return result;
};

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
