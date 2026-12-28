import { asc, getTableColumns, inArray, sql } from "drizzle-orm";
import type { RawAnnouncementType } from "~/constants/common.announcement";
import type { RawCommunityPostType } from "~/constants/common.community";
import type { rawEventsSchemaType } from "~/constants/common.events";
import { db } from "~/db/connect";
import {
  type AnnouncementRow,
  announcements,
  type CommunityPostRow,
  communityPosts,
  type EventRow,
  type PollRow,
  pollVotes,
  polls,
  postReactions,
  type TimetableRow,
  type TimetableSchedule,
} from "~/db/schema";

export type CommunityPostTypeWithId = RawCommunityPostType & {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
  author: { id: string; name: string; username: string };
  views: number;
  likes: string[];
  savedBy: string[];
};

export type PollType = {
  _id: string;
  question: string;
  description?: string;
  options: string[];
  multipleChoice: boolean;
  closesAt: Date;
  votes: { option: string; userId: string; createdAt: Date }[];
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
};

export type AnnouncementTypeWithId = RawAnnouncementType & {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: { id: string; name: string; username: string };
};

export interface EventJSONType extends rawEventsSchemaType {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TimeTableWithID {
  _id: string;
  department_code: string;
  sectionName: string;
  year: number;
  semester: number;
  schedule: TimetableSchedule;
  author: string;
  createdAt: Date;
  updatedAt: Date;
  status: "draft" | "published" | "archived";
}

/** Expired announcements read as deleted, as under the old TTL index; the cron purge removes them. */
export const liveAnnouncement = sql`${announcements.expiresAt} > now()`;

/** Polls stay readable for a week after closing, then the cron purge removes them. */
export const readablePoll = sql`${polls.closesAt} > now() - interval '7 days'`;

/** Post columns for lists, which never render the rich-text body. */
export const { contentJson: _contentJson, ...postListColumns } =
  getTableColumns(communityPosts);

type PostListRow = Omit<CommunityPostRow, "contentJson"> &
  Partial<Pick<CommunityPostRow, "contentJson">>;

export async function loadReactions(postIds: string[]) {
  const byPost = new Map<string, { likes: string[]; savedBy: string[] }>();
  if (postIds.length === 0) return byPost;
  const rows = await db
    .select({
      postId: postReactions.postId,
      userId: postReactions.userId,
      kind: postReactions.kind,
    })
    .from(postReactions)
    .where(inArray(postReactions.postId, postIds))
    .orderBy(asc(postReactions.createdAt));
  for (const row of rows) {
    let entry = byPost.get(row.postId);
    if (!entry) {
      entry = { likes: [], savedBy: [] };
      byPost.set(row.postId, entry);
    }
    (row.kind === "like" ? entry.likes : entry.savedBy).push(row.userId);
  }
  return byPost;
}

export function toPost(
  row: PostListRow,
  reactions?: { likes: string[]; savedBy: string[] }
): CommunityPostTypeWithId {
  return {
    _id: row.id,
    title: row.title,
    content: row.content,
    content_json: (row.contentJson ??
      undefined) as CommunityPostTypeWithId["content_json"],
    category: row.category as CommunityPostTypeWithId["category"],
    subCategory: row.subCategory,
    views: row.views,
    author: {
      id: row.authorId,
      name: row.authorName,
      username: row.authorUsername,
    },
    likes: reactions?.likes ?? [],
    savedBy: reactions?.savedBy ?? [],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function toPostsWithReactions(rows: PostListRow[]) {
  const reactions = await loadReactions(rows.map((r) => r.id));
  return rows.map((row) => toPost(row, reactions.get(row.id)));
}

export async function loadVotes(pollIds: string[]) {
  const byPoll = new Map<string, PollType["votes"]>();
  if (pollIds.length === 0) return byPoll;
  const rows = await db
    .select({
      pollId: pollVotes.pollId,
      option: pollVotes.option,
      userId: pollVotes.userId,
      createdAt: pollVotes.createdAt,
    })
    .from(pollVotes)
    .where(inArray(pollVotes.pollId, pollIds))
    .orderBy(asc(pollVotes.createdAt));
  for (const { pollId, ...vote } of rows) {
    const list = byPoll.get(pollId);
    if (list) list.push(vote);
    else byPoll.set(pollId, [vote]);
  }
  return byPoll;
}

export function toPoll(row: PollRow, votes: PollType["votes"] = []): PollType {
  return {
    _id: row.id,
    question: row.question,
    description: row.description ?? undefined,
    options: row.options,
    multipleChoice: row.multipleChoice,
    closesAt: row.closesAt,
    votes,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function toPollsWithVotes(rows: PollRow[]) {
  const votes = await loadVotes(rows.map((r) => r.id));
  return rows.map((row) => toPoll(row, votes.get(row.id)));
}

export function toAnnouncement(row: AnnouncementRow): AnnouncementTypeWithId {
  return {
    _id: row.id,
    title: row.title,
    content: row.content,
    // Never stored: the Mongo schema dropped it too.
    content_json: null,
    relatedFor: row.relatedFor as AnnouncementTypeWithId["relatedFor"],
    expiresAt: row.expiresAt,
    createdBy: {
      id: row.createdById,
      name: row.createdByName,
      username: row.createdByUsername,
    },
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toEvent(row: EventRow): EventJSONType {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    links: row.links,
    time: row.time,
    endDate: row.endDate ?? undefined,
    eventType: row.eventType as EventJSONType["eventType"],
    location: row.location ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toTimetable(row: TimetableRow): TimeTableWithID {
  return {
    _id: row.id,
    department_code: row.departmentCode,
    sectionName: row.sectionName,
    year: row.year,
    semester: row.semester,
    schedule: row.schedule,
    author: row.author,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
