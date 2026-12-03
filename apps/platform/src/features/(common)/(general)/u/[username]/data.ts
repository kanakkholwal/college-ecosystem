import { createServerFn } from "@tanstack/react-start";
import { eq, or } from "drizzle-orm";
import { getSession } from "~/auth/server";
import { getAcademicYear, isValidRollNumber } from "~/constants";
import { toHostelId } from "~/constants/hostel_n_outpass";
import { db } from "~/db/connect";
import { users } from "~/db/schema/auth-schema";
import dbConnect from "~/lib/dbConnect";
import Announcement, {
  type AnnouncementTypeWithId,
} from "~/models/announcement";
import CommunityPost, {
  type CommunityPostTypeWithId,
} from "~/models/community";
import { HostelModel } from "~/models/hostel_n_outpass";
import Poll, { type PollType } from "~/models/poll";
import ResultModel from "~/models/result";
import { serialize } from "~/utils/serialize";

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
        await dbConnect();
        const doc = await HostelModel.findById(hostelId)
          .select("name")
          .lean<{ name: string }>();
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
      await dbConnect();
      const doc = await ResultModel.findOne({
        rollNo: { $in: [username.toLowerCase(), username.toUpperCase()] },
      })
        .select("rollNo")
        .lean<{ rollNo: string }>();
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

const liveAnnouncements = (userId: string) => ({
  "createdBy.id": userId,
  // The TTL index sweeps about once a minute, so expired rows can linger.
  expiresAt: { $not: { $lte: new Date() } },
});

/** Per-tab totals; a null entry means that count could not be read. */
const getActivityCountsServerFn = createServerFn({ method: "POST" })
  .validator((args: [Profile]) => args)
  .handler(
    async ({ data: [profile] }): Promise<Record<ProfileTab, number | null>> => {
      const unknown = { posts: null, polls: null, announcements: null };
      try {
        await dbConnect();
      } catch (err) {
        console.error("[profile] activity counts failed", err);
        return unknown;
      }
      const [posts, polls, announcements] = await Promise.allSettled([
        CommunityPost.countDocuments({ "author.id": profile.id }),
        // Polls store the author's username, not their id.
        Poll.countDocuments({ createdBy: profile.username }),
        Announcement.countDocuments(liveAnnouncements(profile.id)),
      ]);
      const value = (r: PromiseSettledResult<number>) =>
        r.status === "fulfilled" ? r.value : null;
      return {
        posts: value(posts),
        polls: value(polls),
        announcements: value(announcements),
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
    await dbConnect();
    const posts = await CommunityPost.find({ "author.id": userId })
      .sort({ createdAt: -1 })
      .skip(skip("posts", page))
      .limit(PAGE_SIZE.posts)
      .select("-content_json")
      .lean();
    return serialize<CommunityPostTypeWithId[]>(posts);
  });

export const getUserPosts = async (userId: string, page: number) => {
  const result = await getUserPostsServerFn({ data: [userId, page] });
  return result;
};

const getUserPollsServerFn = createServerFn({ method: "POST" })
  .validator((args: [string, number]) => args)
  .handler(async ({ data: [username, page] }) => {
    await dbConnect();
    const polls = await Poll.find({ createdBy: username })
      .sort({ createdAt: -1 })
      .skip(skip("polls", page))
      .limit(PAGE_SIZE.polls)
      .lean();
    return serialize<PollType[]>(polls);
  });

export const getUserPolls = async (username: string, page: number) => {
  const result = await getUserPollsServerFn({ data: [username, page] });
  return result;
};

const getUserAnnouncementsServerFn = createServerFn({ method: "POST" })
  .validator((args: [string, number]) => args)
  .handler(async ({ data: [userId, page] }) => {
    await dbConnect();
    const announcements = await Announcement.find(liveAnnouncements(userId))
      .sort({ createdAt: -1 })
      .skip(skip("announcements", page))
      .limit(PAGE_SIZE.announcements)
      .select("title content relatedFor createdAt expiresAt")
      .lean();
    return serialize<
      (Pick<
        AnnouncementTypeWithId,
        "_id" | "title" | "content" | "relatedFor" | "createdAt"
      > & { expiresAt?: string })[]
    >(announcements);
  });

export const getUserAnnouncements = async (userId: string, page: number) => {
  const result = await getUserAnnouncementsServerFn({ data: [userId, page] });
  return result;
};
