import { createServerFn } from "@tanstack/react-start";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { getCurrentSession } from "~/auth/guards";
import { isAdminLike } from "~/auth/roles";
import { db } from "~/db/connect";
import {
  spaceBans,
  spaceComments,
  spacePollVotes,
  spacePosts,
  spaces,
  spaceVotes,
  users,
} from "~/db/schema";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import { type AlertItem, clampSince } from "~/lib/alerts/types";
import { consumeRateLimit } from "~/lib/rate-limit";
import { canUseSpaces, hasAlias } from "~/lib/spaces/access";
import { threadHandle } from "~/lib/spaces/handle";
import { excerpt, renderSpaceText } from "~/lib/spaces/render";
import {
  aliasSchema,
  type SpaceCommentInput,
  type SpaceInput,
  type SpacePostInput,
  type SpaceSort,
  spaceCommentInputSchema,
  spaceInputSchema,
  spacePostInputSchema,
} from "~/lib/spaces/schema";

const PAGE_SIZE = 20;
const ALIAS_COOLDOWN_DAYS = 30;
// Every write is limited per account. Reads aren't: each check is a database write, and reads
// already need a signed-in student.
const LIMITS = {
  post: { max: 5, windowSeconds: 60 * 60 },
  comment: { max: 30, windowSeconds: 60 * 60 },
  vote: { max: 300, windowSeconds: 60 * 60 },
  delete: { max: 30, windowSeconds: 60 * 60 },
  // Each attempt reveals whether an alias is taken, so tries are capped, not only changes.
  alias: { max: 10, windowSeconds: 60 * 60 },
};

export type SpaceAuthor = {
  identity: "alias" | "anonymous";
  name: string;
  /** Only filled for admins, so they can act on abuse. */
  real?: { username: string; name: string };
};

export type SpaceSummary = {
  id: string;
  slug: string;
  name: string;
  description: string;
  allowAnonymous: boolean;
};

export type SpacePoll = {
  options: string[];
  counts: number[];
  total: number;
  multiple: boolean;
  closesAt: string | null;
  closed: boolean;
  mine: number[];
};

export type SpacePostCard = {
  id: string;
  space: { slug: string; name: string };
  kind: "text" | "poll";
  title: string;
  excerpt: string;
  author: SpaceAuthor;
  score: number;
  myVote: -1 | 0 | 1;
  commentCount: number;
  createdAt: string;
  mine: boolean;
  pinned: boolean;
  /** Feed preview for polls: shares and totals, without who voted. */
  pollPreview?: {
    options: string[];
    counts: number[];
    total: number;
    closesAt: string | null;
  };
};

export type SpaceCommentView = {
  id: string;
  parentId: string | null;
  body: string;
  edited: boolean;
  author: SpaceAuthor;
  isOp: boolean;
  mine: boolean;
  createdAt: string;
};

export type SpacePostDetail = SpacePostCard & {
  html: string;
  poll: SpacePoll | null;
  comments: SpaceCommentView[];
  allowAnonymous: boolean;
  /** The viewer's anonymous name in this thread, so the composer can show who they post as. */
  myHandle: string | null;
  locked: boolean;
  /** Only admins load hidden posts, so they can restore them. */
  hidden: boolean;
};

export type SpacesViewer = {
  alias: string | null;
  banned: { reason: string; expiresAt: string | null } | null;
  isAdmin: boolean;
};

// --- Access ---

async function requireMember() {
  const session = await getCurrentSession();
  if (!session) throw new UserFacingError("Sign in to use Spaces");
  if (!canUseSpaces(session.user)) {
    throw new UserFacingError("Spaces are open to students only");
  }
  return { user: session.user, isAdmin: isAdminLike(session.user) };
}

async function activeBan(userId: string) {
  const [ban] = await db
    .select()
    .from(spaceBans)
    .where(
      and(
        eq(spaceBans.userId, userId),
        or(isNull(spaceBans.expiresAt), gt(spaceBans.expiresAt, sql`now()`))
      )
    )
    .limit(1);
  return ban ?? null;
}

async function throttle(action: keyof typeof LIMITS, userId: string) {
  const limit = await consumeRateLimit({
    key: `spaces:${action}:${userId}`,
    ...LIMITS[action],
  });
  if (!limit.allowed) {
    throw new UserFacingError(
      `Slow down a little. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} min.`
    );
  }
}

async function requirePoster(action: "post" | "comment" | "vote") {
  const member = await requireMember();
  const ban = await activeBan(member.user.id);
  if (ban) throw new UserFacingError(`You can't post in Spaces: ${ban.reason}`);
  await throttle(action, member.user.id);
  return member;
}

async function readAlias(userId: string) {
  const [row] = await db
    .select({ alias: users.displayUsername })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return hasAlias(row?.alias) ? row.alias : null;
}

async function requireAdmin() {
  const member = await requireMember();
  if (!member.isAdmin) throw new UserFacingError("Only admins can do that");
  return member;
}

// --- Shaping ---

type AuthorRow = {
  identity: "alias" | "anonymous";
  aliasName: string | null;
  handle: string | null;
  realUsername: string;
  realName: string;
};

function toAuthor(row: AuthorRow, isAdmin: boolean): SpaceAuthor {
  const name =
    row.identity === "anonymous"
      ? (row.handle ?? "Anonymous")
      : (row.aliasName ?? "Member");
  return {
    identity: row.identity,
    name,
    ...(isAdmin
      ? { real: { username: row.realUsername, name: row.realName } }
      : {}),
  };
}

const postColumns = {
  id: spacePosts.id,
  kind: spacePosts.kind,
  title: spacePosts.title,
  body: spacePosts.body,
  identity: spacePosts.identity,
  aliasName: spacePosts.aliasName,
  handle: spacePosts.handle,
  authorId: spacePosts.authorId,
  score: spacePosts.score,
  commentCount: spacePosts.commentCount,
  createdAt: spacePosts.createdAt,
  pollOptions: spacePosts.pollOptions,
  pollMultiple: spacePosts.pollMultiple,
  pollClosesAt: spacePosts.pollClosesAt,
  spaceSlug: spaces.slug,
  spaceName: spaces.name,
  allowAnonymous: spaces.allowAnonymous,
  pinned: spacePosts.pinned,
  locked: spacePosts.locked,
  hidden: spacePosts.hidden,
  realUsername: users.username,
  realName: users.name,
};

type PostRow = {
  id: string;
  kind: "text" | "poll";
  title: string;
  body: string;
  identity: "alias" | "anonymous";
  aliasName: string | null;
  handle: string | null;
  authorId: string;
  score: number;
  commentCount: number;
  createdAt: Date;
  pollOptions: string[] | null;
  pollMultiple: boolean;
  pollClosesAt: Date | null;
  spaceSlug: string;
  spaceName: string;
  allowAnonymous: boolean;
  pinned: boolean;
  locked: boolean;
  hidden: boolean;
  realUsername: string;
  realName: string;
};

function toCard(
  row: PostRow,
  viewerId: string,
  isAdmin: boolean,
  myVote: number | undefined
): SpacePostCard {
  return {
    id: row.id,
    space: { slug: row.spaceSlug, name: row.spaceName },
    kind: row.kind,
    title: row.title,
    excerpt: excerpt(row.body),
    author: toAuthor(row, isAdmin),
    score: row.score,
    myVote: (myVote ?? 0) as -1 | 0 | 1,
    commentCount: row.commentCount,
    createdAt: row.createdAt.toISOString(),
    mine: row.authorId === viewerId,
    pinned: row.pinned,
  };
}

const HOT = sql`${spacePosts.score} / power(extract(epoch from now() - ${spacePosts.createdAt}) / 3600 + 2, 1.5)`;

// --- Reads ---

export const getSpacesViewerFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<SpacesViewer> => {
    const { user, isAdmin } = await requireMember();
    const [alias, ban] = await Promise.all([
      readAlias(user.id),
      activeBan(user.id),
    ]);
    return {
      alias,
      isAdmin,
      banned: ban
        ? {
            reason: ban.reason,
            expiresAt: ban.expiresAt?.toISOString() ?? null,
          }
        : null,
    };
  }
);

export const listSpacesFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<SpaceSummary[]> => {
    await requireMember();
    return db
      .select({
        id: spaces.id,
        slug: spaces.slug,
        name: spaces.name,
        description: spaces.description,
        allowAnonymous: spaces.allowAnonymous,
      })
      .from(spaces)
      .where(eq(spaces.archived, false))
      .orderBy(asc(spaces.position), asc(spaces.name));
  }
);

export const listSpacePostsFn = createServerFn({ method: "GET" })
  .validator(
    (input: { space?: string; sort?: SpaceSort; page?: number }) => input
  )
  .handler(
    async ({ data }): Promise<{ posts: SpacePostCard[]; hasMore: boolean }> => {
      const { user } = await requireMember();
      const page = Math.max(1, Math.floor(data.page ?? 1));
      const sorted =
        data.sort === "new"
          ? [desc(spacePosts.createdAt)]
          : data.sort === "top"
            ? [desc(spacePosts.score), desc(spacePosts.createdAt)]
            : [desc(HOT), desc(spacePosts.createdAt)];
      const order = data.space ? [desc(spacePosts.pinned), ...sorted] : sorted;

      const rows = await db
        .select(postColumns)
        .from(spacePosts)
        .innerJoin(spaces, eq(spaces.id, spacePosts.spaceId))
        .innerJoin(users, eq(users.id, spacePosts.authorId))
        .where(
          and(
            eq(spacePosts.hidden, false),
            eq(spaces.archived, false),
            data.space ? eq(spaces.slug, data.space) : undefined
          )
        )
        .orderBy(...order)
        .limit(PAGE_SIZE + 1)
        .offset((page - 1) * PAGE_SIZE);

      const shown = rows.slice(0, PAGE_SIZE);
      const votes = shown.length
        ? await db
            .select({ postId: spaceVotes.postId, value: spaceVotes.value })
            .from(spaceVotes)
            .where(
              and(
                eq(spaceVotes.userId, user.id),
                inArray(
                  spaceVotes.postId,
                  shown.map((r) => r.id)
                )
              )
            )
        : [];
      const mine = new Map(votes.map((v) => [v.postId, v.value]));
      const pollIds = shown.filter((r) => r.kind === "poll").map((r) => r.id);
      const tallies = pollIds.length
        ? await db
            .select({
              postId: spacePollVotes.postId,
              option: spacePollVotes.option,
              n: count(),
            })
            .from(spacePollVotes)
            .where(inArray(spacePollVotes.postId, pollIds))
            .groupBy(spacePollVotes.postId, spacePollVotes.option)
        : [];
      const preview = (r: PostRow) => {
        if (r.kind !== "poll" || !r.pollOptions) return undefined;
        const counts = r.pollOptions.map(
          (_, i) =>
            tallies.find((t) => t.postId === r.id && t.option === i)?.n ?? 0
        );
        return {
          options: r.pollOptions,
          counts,
          total: counts.reduce((a, b) => a + b, 0),
          closesAt: r.pollClosesAt?.toISOString() ?? null,
        };
      };
      return {
        // Lists never carry the real author, even for admins; the post page does, behind a menu action.
        posts: shown.map((r) => ({
          ...toCard(r, user.id, false, mine.get(r.id)),
          pollPreview: preview(r),
        })),
        hasMore: rows.length > PAGE_SIZE,
      };
    }
  );

async function loadPoll(
  row: PostRow,
  viewerId: string
): Promise<SpacePoll | null> {
  if (row.kind !== "poll" || !row.pollOptions) return null;
  const tallies = await db
    .select({ option: spacePollVotes.option, n: count() })
    .from(spacePollVotes)
    .where(eq(spacePollVotes.postId, row.id))
    .groupBy(spacePollVotes.option);
  const voters = await db
    .select({ n: sql<number>`count(distinct ${spacePollVotes.userId})::int` })
    .from(spacePollVotes)
    .where(eq(spacePollVotes.postId, row.id));
  const mine = await db
    .select({ option: spacePollVotes.option })
    .from(spacePollVotes)
    .where(
      and(
        eq(spacePollVotes.postId, row.id),
        eq(spacePollVotes.userId, viewerId)
      )
    );
  const counts = row.pollOptions.map(
    (_, i) => tallies.find((t) => t.option === i)?.n ?? 0
  );
  return {
    options: row.pollOptions,
    counts,
    total: voters[0]?.n ?? 0,
    multiple: row.pollMultiple,
    closesAt: row.pollClosesAt?.toISOString() ?? null,
    closed: !!row.pollClosesAt && row.pollClosesAt.getTime() < Date.now(),
    mine: mine.map((m) => m.option),
  };
}

export const getSpacePostFn = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data: id }): Promise<SpacePostDetail | null> => {
    const { user, isAdmin } = await requireMember();
    const [row] = await db
      .select(postColumns)
      .from(spacePosts)
      .innerJoin(spaces, eq(spaces.id, spacePosts.spaceId))
      .innerJoin(users, eq(users.id, spacePosts.authorId))
      .where(
        and(
          eq(spacePosts.id, id),
          isAdmin ? undefined : eq(spacePosts.hidden, false)
        )
      )
      .limit(1);
    if (!row) return null;

    const [vote] = await db
      .select({ value: spaceVotes.value })
      .from(spaceVotes)
      .where(and(eq(spaceVotes.postId, id), eq(spaceVotes.userId, user.id)))
      .limit(1);
    const commentRows = await db
      .select({
        id: spaceComments.id,
        parentId: spaceComments.parentId,
        body: spaceComments.body,
        identity: spaceComments.identity,
        aliasName: spaceComments.aliasName,
        handle: spaceComments.handle,
        authorId: spaceComments.authorId,
        createdAt: spaceComments.createdAt,
        editedAt: spaceComments.editedAt,
        realUsername: users.username,
        realName: users.name,
      })
      .from(spaceComments)
      .innerJoin(users, eq(users.id, spaceComments.authorId))
      .where(and(eq(spaceComments.postId, id), eq(spaceComments.hidden, false)))
      .orderBy(asc(spaceComments.createdAt));

    return {
      ...toCard(row, user.id, isAdmin, vote?.value),
      html: renderSpaceText(row.body),
      poll: await loadPoll(row, user.id),
      allowAnonymous: row.allowAnonymous,
      myHandle: row.allowAnonymous ? await threadHandle(row.id, user.id) : null,
      locked: row.locked,
      hidden: row.hidden,
      comments: commentRows.map((c) => ({
        id: c.id,
        parentId: c.parentId,
        body: c.body,
        edited: !!c.editedAt,
        author: toAuthor(c, isAdmin),
        // Same person and same identity as the post; an alias reply to an anonymous post is not marked.
        isOp: c.authorId === row.authorId && c.identity === row.identity,
        mine: c.authorId === user.id,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  });

export type SpaceSidebar = {
  space: SpaceSummary;
  stats: { posts: number; thisWeek: number; comments: number };
  more: {
    id: string;
    title: string;
    score: number;
    commentCount: number;
    kind: "text" | "poll";
    anonymous: boolean;
  }[];
};

/** About, counts and other hot posts for the post page's side column. */
export const getSpaceSidebarFn = createServerFn({ method: "GET" })
  .validator((input: { slug: string; excludeId: string }) => input)
  .handler(async ({ data }): Promise<SpaceSidebar | null> => {
    await requireMember();
    const [space] = await db
      .select({
        id: spaces.id,
        slug: spaces.slug,
        name: spaces.name,
        description: spaces.description,
        allowAnonymous: spaces.allowAnonymous,
      })
      .from(spaces)
      .where(eq(spaces.slug, data.slug))
      .limit(1);
    if (!space) return null;
    const visible = and(
      eq(spacePosts.spaceId, space.id),
      eq(spacePosts.hidden, false)
    );
    const [[stats], more] = await Promise.all([
      db
        .select({
          posts: count(),
          thisWeek: sql<number>`count(*) filter (where ${spacePosts.createdAt} > now() - interval '7 days')::int`,
          comments: sql<number>`coalesce(sum(${spacePosts.commentCount}), 0)::int`,
        })
        .from(spacePosts)
        .where(visible),
      db
        .select({
          id: spacePosts.id,
          title: spacePosts.title,
          score: spacePosts.score,
          commentCount: spacePosts.commentCount,
          kind: spacePosts.kind,
          identity: spacePosts.identity,
        })
        .from(spacePosts)
        .where(and(visible, sql`${spacePosts.id} <> ${data.excludeId}`))
        .orderBy(desc(HOT), desc(spacePosts.createdAt))
        .limit(5),
    ]);
    return {
      space,
      stats: stats ?? { posts: 0, thisWeek: 0, comments: 0 },
      more: more.map(({ identity, ...m }) => ({
        ...m,
        anonymous: identity === "anonymous",
      })),
    };
  });

// --- Writes ---

export const createSpacePostFn = createServerFn({ method: "POST" })
  .validator((input: SpacePostInput) => input)
  .handler(
    async ({ data }): Promise<ActionResult<{ id: string; space: string }>> =>
      runAction("Couldn't publish your post", async () => {
        const parsed = spacePostInputSchema.safeParse(data);
        if (!parsed.success) {
          throw new UserFacingError(
            parsed.error.issues[0]?.message ?? "Check your post"
          );
        }
        const input = parsed.data;
        const { user, isAdmin } = await requirePoster("post");
        const [space] = await db
          .select()
          .from(spaces)
          .where(and(eq(spaces.id, input.spaceId), eq(spaces.archived, false)))
          .limit(1);
        if (!space) throw new UserFacingError("That space doesn't exist");
        if (space.locked && !isAdmin) {
          throw new UserFacingError(`${space.name} is read-only right now`);
        }
        if (input.identity === "anonymous" && !space.allowAnonymous) {
          throw new UserFacingError(
            `${space.name} doesn't allow anonymous posts`
          );
        }
        const alias = await readAlias(user.id);
        if (input.identity === "alias" && !alias) {
          throw new UserFacingError(
            "Set an alias in Settings before posting with it"
          );
        }

        const id = crypto.randomUUID().replaceAll("-", "").slice(0, 24);
        const isPoll = input.kind === "poll";
        await db.insert(spacePosts).values({
          id,
          spaceId: space.id,
          kind: input.kind,
          title: input.title,
          body: input.body,
          identity: input.identity,
          authorId: user.id,
          aliasName: input.identity === "alias" ? alias : null,
          handle:
            input.identity === "anonymous"
              ? await threadHandle(id, user.id)
              : null,
          pollOptions: isPoll ? input.pollOptions : null,
          pollMultiple: isPoll ? !!input.pollMultiple : false,
          pollClosesAt: isPoll
            ? new Date(Date.now() + (input.pollHours ?? 72) * 3_600_000)
            : null,
        });
        return { id, space: space.slug };
      })
  );

export const deleteSpacePostFn = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(
    async ({ data: id }): Promise<ActionResult<true>> =>
      runAction("Couldn't delete the post", async () => {
        const { user, isAdmin } = await requireMember();
        await throttle("delete", user.id);
        const [post] = await db
          .select({ authorId: spacePosts.authorId })
          .from(spacePosts)
          .where(eq(spacePosts.id, id))
          .limit(1);
        if (!post) throw new UserFacingError("Post not found");
        if (post.authorId !== user.id && !isAdmin) {
          throw new UserFacingError("You can only delete your own posts");
        }
        await db.delete(spacePosts).where(eq(spacePosts.id, id));
        return true as const;
      })
  );

export const voteSpacePostFn = createServerFn({ method: "POST" })
  .validator((input: { postId: string; value: -1 | 0 | 1 }) => input)
  .handler(
    async ({ data }): Promise<ActionResult<{ score: number }>> =>
      runAction("Couldn't save your vote", async () => {
        if (![-1, 0, 1].includes(data.value))
          throw new UserFacingError("Invalid vote");
        const { user } = await requirePoster("vote");
        if (data.value === 0) {
          await db
            .delete(spaceVotes)
            .where(
              and(
                eq(spaceVotes.postId, data.postId),
                eq(spaceVotes.userId, user.id)
              )
            );
        } else {
          await db
            .insert(spaceVotes)
            .values({ postId: data.postId, userId: user.id, value: data.value })
            .onConflictDoUpdate({
              target: [spaceVotes.postId, spaceVotes.userId],
              set: { value: data.value },
            });
        }
        const [row] = await db
          .update(spacePosts)
          .set({
            score: sql`(select coalesce(sum(${spaceVotes.value}), 0) from ${spaceVotes} where ${spaceVotes.postId} = ${data.postId})`,
          })
          .where(eq(spacePosts.id, data.postId))
          .returning({ score: spacePosts.score });
        if (!row) throw new UserFacingError("Post not found");
        return { score: row.score };
      })
  );

export const votePollFn = createServerFn({ method: "POST" })
  .validator((input: { postId: string; options: number[] }) => input)
  .handler(
    async ({ data }): Promise<ActionResult<true>> =>
      runAction("Couldn't save your vote", async () => {
        const { user } = await requirePoster("vote");
        const [post] = await db
          .select({
            options: spacePosts.pollOptions,
            multiple: spacePosts.pollMultiple,
            closesAt: spacePosts.pollClosesAt,
          })
          .from(spacePosts)
          .where(
            and(eq(spacePosts.id, data.postId), eq(spacePosts.kind, "poll"))
          )
          .limit(1);
        if (!post?.options) throw new UserFacingError("Poll not found");
        if (post.closesAt && post.closesAt.getTime() < Date.now()) {
          throw new UserFacingError("This poll has closed");
        }
        const chosen = [...new Set(data.options)].filter(
          (i) =>
            Number.isInteger(i) && i >= 0 && i < (post.options?.length ?? 0)
        );
        if (chosen.length === 0) throw new UserFacingError("Pick an option");
        if (!post.multiple && chosen.length > 1) {
          throw new UserFacingError("Pick one option");
        }
        await db.transaction(async (tx) => {
          await tx
            .delete(spacePollVotes)
            .where(
              and(
                eq(spacePollVotes.postId, data.postId),
                eq(spacePollVotes.userId, user.id)
              )
            );
          await tx.insert(spacePollVotes).values(
            chosen.map((option) => ({
              postId: data.postId,
              userId: user.id,
              option,
            }))
          );
        });
        return true as const;
      })
  );

export const addSpaceCommentFn = createServerFn({ method: "POST" })
  .validator((input: SpaceCommentInput) => input)
  .handler(
    async ({ data }): Promise<ActionResult<true>> =>
      runAction("Couldn't post your comment", async () => {
        const parsed = spaceCommentInputSchema.safeParse(data);
        if (!parsed.success) {
          throw new UserFacingError(
            parsed.error.issues[0]?.message ?? "Check your comment"
          );
        }
        const input = parsed.data;
        const { user, isAdmin } = await requirePoster("comment");
        const [post] = await db
          .select({
            id: spacePosts.id,
            allowAnonymous: spaces.allowAnonymous,
            locked: spacePosts.locked,
          })
          .from(spacePosts)
          .innerJoin(spaces, eq(spaces.id, spacePosts.spaceId))
          .where(
            and(eq(spacePosts.id, input.postId), eq(spacePosts.hidden, false))
          )
          .limit(1);
        if (!post) throw new UserFacingError("Post not found");
        if (post.locked && !isAdmin) {
          throw new UserFacingError("Comments are locked on this post");
        }
        if (input.identity === "anonymous" && !post.allowAnonymous) {
          throw new UserFacingError(
            "This space doesn't allow anonymous comments"
          );
        }
        // One reply level: a reply to a reply joins the top comment's replies.
        let parentId = input.parentId;
        if (parentId) {
          const [parent] = await db
            .select({ parentId: spaceComments.parentId })
            .from(spaceComments)
            .where(
              and(
                eq(spaceComments.id, parentId),
                eq(spaceComments.postId, post.id)
              )
            )
            .limit(1);
          if (!parent) throw new UserFacingError("That comment is gone");
          parentId = parent.parentId ?? parentId;
        }
        const alias = await readAlias(user.id);
        if (input.identity === "alias" && !alias) {
          throw new UserFacingError(
            "Set an alias in Settings before commenting with it"
          );
        }
        await db.transaction(async (tx) => {
          await tx.insert(spaceComments).values({
            postId: post.id,
            parentId,
            body: input.body,
            identity: input.identity,
            authorId: user.id,
            aliasName: input.identity === "alias" ? alias : null,
            handle:
              input.identity === "anonymous"
                ? await threadHandle(post.id, user.id)
                : null,
          });
          await tx
            .update(spacePosts)
            .set({ commentCount: sql`${spacePosts.commentCount} + 1` })
            .where(eq(spacePosts.id, post.id));
        });
        return true as const;
      })
  );

export const editSpaceCommentFn = createServerFn({ method: "POST" })
  .validator((input: { id: string; body: string }) => input)
  .handler(
    async ({ data }): Promise<ActionResult<true>> =>
      runAction("Couldn't save your edit", async () => {
        const { user } = await requirePoster("comment");
        const [comment] = await db
          .select({
            authorId: spaceComments.authorId,
            identity: spaceComments.identity,
          })
          .from(spaceComments)
          .where(eq(spaceComments.id, data.id))
          .limit(1);
        if (!comment) throw new UserFacingError("Comment not found");
        if (comment.authorId !== user.id)
          throw new UserFacingError("You can only edit your own comments");
        const parsed = spaceCommentInputSchema.safeParse({
          postId: "edit",
          parentId: null,
          body: data.body,
          identity: comment.identity,
        });
        if (!parsed.success) {
          throw new UserFacingError(
            parsed.error.issues[0]?.message ?? "Check your comment"
          );
        }
        await db
          .update(spaceComments)
          .set({ body: parsed.data.body, editedAt: new Date() })
          .where(eq(spaceComments.id, data.id));
        return true as const;
      })
  );

export const deleteSpaceCommentFn = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(
    async ({ data: id }): Promise<ActionResult<true>> =>
      runAction("Couldn't delete the comment", async () => {
        const { user, isAdmin } = await requireMember();
        await throttle("delete", user.id);
        const [comment] = await db
          .select({
            authorId: spaceComments.authorId,
            postId: spaceComments.postId,
          })
          .from(spaceComments)
          .where(eq(spaceComments.id, id))
          .limit(1);
        if (!comment) throw new UserFacingError("Comment not found");
        if (comment.authorId !== user.id && !isAdmin) {
          throw new UserFacingError("You can only delete your own comments");
        }
        await db.transaction(async (tx) => {
          const removed = await tx
            .delete(spaceComments)
            .where(or(eq(spaceComments.id, id), eq(spaceComments.parentId, id)))
            .returning({ id: spaceComments.id });
          await tx
            .update(spacePosts)
            .set({
              commentCount: sql`greatest(${spacePosts.commentCount} - ${removed.length}, 0)`,
            })
            .where(eq(spacePosts.id, comment.postId));
        });
        return true as const;
      })
  );

// --- Alerts ---

/** Replies to the viewer's posts and comments since `since`, for desktop notifications. */
export const getSpacesAlertsFn = createServerFn({ method: "GET" })
  .validator((since: string) => since)
  .handler(async ({ data: since }): Promise<AlertItem[]> => {
    const session = await getCurrentSession();
    if (!session || !canUseSpaces(session.user)) return [];
    const me = session.user.id;
    const rows = await db
      .select({
        id: spaceComments.id,
        body: spaceComments.body,
        identity: spaceComments.identity,
        alias: spaceComments.aliasName,
        handle: spaceComments.handle,
        parentId: spaceComments.parentId,
        createdAt: spaceComments.createdAt,
        postId: spacePosts.id,
        postTitle: spacePosts.title,
        postAuthor: spacePosts.authorId,
        slug: spaces.slug,
      })
      .from(spaceComments)
      .innerJoin(spacePosts, eq(spacePosts.id, spaceComments.postId))
      .innerJoin(spaces, eq(spaces.id, spacePosts.spaceId))
      .where(
        and(
          gt(spaceComments.createdAt, clampSince(since)),
          eq(spaceComments.hidden, false),
          sql`${spaceComments.authorId} <> ${me}`,
          or(
            eq(spacePosts.authorId, me),
            sql`${spaceComments.parentId} in (select id from ${spaceComments} where author_id = ${me})`
          )
        )
      )
      .orderBy(desc(spaceComments.createdAt))
      .limit(10);
    return rows.map((r) => {
      const who =
        r.identity === "alias" && r.alias
          ? `@${r.alias}`
          : (r.handle ?? "Someone");
      const onMyComment = r.parentId !== null && r.postAuthor !== me;
      return {
        id: `space-comment-${r.id}`,
        title: `${who} replied to your ${onMyComment ? "comment" : "post"}`,
        body: `${r.postTitle}: ${excerpt(r.body, 120)}`,
        url: `/spaces/${r.slug}/${r.postId}`,
        at: r.createdAt.toISOString(),
      };
    });
  });

// --- Alias ---

export const getSpacesProfileVisibilityFn = createServerFn({
  method: "GET",
}).handler(async (): Promise<boolean> => {
  const session = await getCurrentSession();
  if (!session) return false;
  const [row] = await db
    .select({ show: users.showSpacesOnProfile })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);
  return row?.show ?? false;
});

export const setSpacesProfileVisibilityFn = createServerFn({ method: "POST" })
  .validator((show: boolean) => show)
  .handler(
    async ({ data: show }): Promise<ActionResult<boolean>> =>
      runAction("Couldn't save that", async () => {
        const session = await getCurrentSession();
        if (!session) throw new UserFacingError("Sign in first");
        if (!canUseSpaces(session.user)) {
          throw new UserFacingError("Spaces are open to students only");
        }
        await throttle("alias", session.user.id);
        await db
          .update(users)
          .set({ showSpacesOnProfile: show })
          .where(eq(users.id, session.user.id));
        return show;
      })
  );

export const setSpacesAliasFn = createServerFn({ method: "POST" })
  .validator((alias: string) => alias)
  .handler(
    async ({ data }): Promise<ActionResult<{ alias: string }>> =>
      runAction("Couldn't save your alias", async () => {
        const session = await getCurrentSession();
        if (!session) throw new UserFacingError("Sign in first");
        if (!canUseSpaces(session.user)) {
          throw new UserFacingError("Spaces are open to students only");
        }
        await throttle("alias", session.user.id);
        const parsed = aliasSchema.safeParse(data);
        if (!parsed.success) {
          throw new UserFacingError(
            parsed.error.issues[0]?.message ?? "Check your alias"
          );
        }
        const alias = parsed.data;
        if (alias.toLowerCase() === session.user.username?.toLowerCase()) {
          throw new UserFacingError("Pick something other than your username");
        }
        const [me] = await db
          .select({ changedAt: users.displayUsernameChangedAt })
          .from(users)
          .where(eq(users.id, session.user.id))
          .limit(1);
        const next = me?.changedAt
          ? me.changedAt.getTime() + ALIAS_COOLDOWN_DAYS * 86_400_000
          : 0;
        if (next > Date.now()) {
          throw new UserFacingError(
            `You can change your alias again on ${new Date(next).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
          );
        }
        const [taken] = await db
          .select({ id: users.id })
          .from(users)
          .where(
            sql`lower(${users.displayUsername}) = ${alias.toLowerCase()} and ${users.id} <> ${session.user.id}`
          )
          .limit(1);
        if (taken) throw new UserFacingError("That alias is taken");
        await db
          .update(users)
          .set({ displayUsername: alias, displayUsernameChangedAt: new Date() })
          .where(eq(users.id, session.user.id));
        return { alias };
      })
  );

// --- Admin ---

export const banFromSpacesFn = createServerFn({ method: "POST" })
  .validator(
    (input: {
      postId?: string;
      commentId?: string;
      reason: string;
      days: number | null;
    }) => input
  )
  .handler(
    async ({ data }): Promise<ActionResult<true>> =>
      runAction("Couldn't ban this user", async () => {
        const { user } = await requireAdmin();
        const reason =
          data.reason.trim().slice(0, 200) || "Broke the Spaces rules";
        const [target] = data.postId
          ? await db
              .select({ authorId: spacePosts.authorId })
              .from(spacePosts)
              .where(eq(spacePosts.id, data.postId))
          : data.commentId
            ? await db
                .select({ authorId: spaceComments.authorId })
                .from(spaceComments)
                .where(eq(spaceComments.id, data.commentId))
            : [];
        if (!target) throw new UserFacingError("Couldn't find who wrote that");
        const expiresAt = data.days
          ? new Date(Date.now() + data.days * 86_400_000)
          : null;
        await db
          .insert(spaceBans)
          .values({
            userId: target.authorId,
            reason,
            bannedBy: user.id,
            expiresAt,
          })
          .onConflictDoUpdate({
            target: spaceBans.userId,
            set: {
              reason,
              bannedBy: user.id,
              expiresAt,
              createdAt: new Date(),
            },
          });
        return true as const;
      })
  );

export type SpaceBanRow = {
  userId: string;
  username: string;
  name: string;
  reason: string;
  expiresAt: string | null;
  createdAt: string;
};

export const listSpaceBansFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<SpaceBanRow[]> => {
    await requireAdmin();
    const rows = await db
      .select({
        userId: spaceBans.userId,
        username: users.username,
        name: users.name,
        reason: spaceBans.reason,
        expiresAt: spaceBans.expiresAt,
        createdAt: spaceBans.createdAt,
      })
      .from(spaceBans)
      .innerJoin(users, eq(users.id, spaceBans.userId))
      .orderBy(desc(spaceBans.createdAt));
    return rows.map((r) => ({
      ...r,
      expiresAt: r.expiresAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    }));
  }
);

export const unbanFromSpacesFn = createServerFn({ method: "POST" })
  .validator((userId: string) => userId)
  .handler(
    async ({ data }): Promise<ActionResult<true>> =>
      runAction("Couldn't lift the ban", async () => {
        await requireAdmin();
        await db.delete(spaceBans).where(eq(spaceBans.userId, data));
        return true as const;
      })
  );

export type AdminSpaceRow = SpaceSummary & {
  archived: boolean;
  locked: boolean;
  posts: number;
};

export const listAdminSpacesFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<AdminSpaceRow[]> => {
    await requireAdmin();
    return db
      .select({
        id: spaces.id,
        slug: spaces.slug,
        name: spaces.name,
        description: spaces.description,
        allowAnonymous: spaces.allowAnonymous,
        archived: spaces.archived,
        locked: spaces.locked,
        posts: sql<number>`(select count(*)::int from ${spacePosts} where ${spacePosts.spaceId} = ${spaces.id})`,
      })
      .from(spaces)
      .orderBy(asc(spaces.position), asc(spaces.name));
  }
);

export const saveSpaceFn = createServerFn({ method: "POST" })
  .validator((input: { id: string | null; values: SpaceInput }) => input)
  .handler(
    async ({ data }): Promise<ActionResult<true>> =>
      runAction(
        "Couldn't save the space",
        async () => {
          await requireAdmin();
          const parsed = spaceInputSchema.safeParse(data.values);
          if (!parsed.success) {
            throw new UserFacingError(
              parsed.error.issues[0]?.message ?? "Check the fields"
            );
          }
          if (data.id) {
            await db
              .update(spaces)
              .set(parsed.data)
              .where(eq(spaces.id, data.id));
          } else {
            const [last] = await db
              .select({
                position: sql<number>`coalesce(max(${spaces.position}), -1)`,
              })
              .from(spaces);
            await db
              .insert(spaces)
              .values({ ...parsed.data, position: (last?.position ?? -1) + 1 });
          }
          return true as const;
        },
        { duplicate: "A space with that slug already exists" }
      )
  );

export const setSpaceFlagsFn = createServerFn({ method: "POST" })
  .validator(
    (input: { id: string; archived?: boolean; locked?: boolean }) => input
  )
  .handler(
    async ({ data }): Promise<ActionResult<true>> =>
      runAction("Couldn't update the space", async () => {
        await requireAdmin();
        const set = {
          ...(data.archived === undefined ? {} : { archived: data.archived }),
          ...(data.locked === undefined ? {} : { locked: data.locked }),
        };
        if (Object.keys(set).length) {
          await db.update(spaces).set(set).where(eq(spaces.id, data.id));
        }
        return true as const;
      })
  );

/** Swaps a space with its neighbour in the filter row. */
export const moveSpaceFn = createServerFn({ method: "POST" })
  .validator((input: { id: string; direction: "up" | "down" }) => input)
  .handler(
    async ({ data }): Promise<ActionResult<true>> =>
      runAction("Couldn't move the space", async () => {
        await requireAdmin();
        const all = await db
          .select({ id: spaces.id })
          .from(spaces)
          .orderBy(asc(spaces.position), asc(spaces.name));
        const from = all.findIndex((s) => s.id === data.id);
        const to = data.direction === "up" ? from - 1 : from + 1;
        if (from < 0 || to < 0 || to >= all.length) return true as const;
        const order = all.map((s) => s.id);
        [order[from], order[to]] = [order[to], order[from]];
        await db.transaction(async (tx) => {
          for (const [position, id] of order.entries()) {
            await tx.update(spaces).set({ position }).where(eq(spaces.id, id));
          }
        });
        return true as const;
      })
  );

export const setPostFlagsFn = createServerFn({ method: "POST" })
  .validator(
    (input: {
      id: string;
      pinned?: boolean;
      locked?: boolean;
      hidden?: boolean;
    }) => input
  )
  .handler(
    async ({ data }): Promise<ActionResult<true>> =>
      runAction("Couldn't update the post", async () => {
        await requireAdmin();
        const set = {
          ...(data.pinned === undefined ? {} : { pinned: data.pinned }),
          ...(data.locked === undefined ? {} : { locked: data.locked }),
          ...(data.hidden === undefined ? {} : { hidden: data.hidden }),
        };
        if (Object.keys(set).length) {
          await db
            .update(spacePosts)
            .set(set)
            .where(eq(spacePosts.id, data.id));
        }
        return true as const;
      })
  );

export const setCommentHiddenFn = createServerFn({ method: "POST" })
  .validator((input: { id: string; hidden: boolean }) => input)
  .handler(
    async ({ data }): Promise<ActionResult<true>> =>
      runAction("Couldn't update the comment", async () => {
        await requireAdmin();
        await db
          .update(spaceComments)
          .set({ hidden: data.hidden })
          .where(eq(spaceComments.id, data.id));
        return true as const;
      })
  );

export type ModerationItem = {
  kind: "post" | "comment";
  id: string;
  /** Post id for links; the comment's post for comments. */
  postId: string;
  space: { slug: string; name: string };
  text: string;
  shownAs: string;
  identity: "alias" | "anonymous";
  author: { username: string; name: string };
  hidden: boolean;
  createdAt: string;
};

/** The newest posts and comments across all spaces, hidden ones included, with the real author. */
export const listModerationFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<ModerationItem[]> => {
    await requireAdmin();
    const [posts, comments] = await Promise.all([
      db
        .select({
          id: spacePosts.id,
          title: spacePosts.title,
          identity: spacePosts.identity,
          aliasName: spacePosts.aliasName,
          handle: spacePosts.handle,
          hidden: spacePosts.hidden,
          createdAt: spacePosts.createdAt,
          slug: spaces.slug,
          spaceName: spaces.name,
          username: users.username,
          name: users.name,
        })
        .from(spacePosts)
        .innerJoin(spaces, eq(spaces.id, spacePosts.spaceId))
        .innerJoin(users, eq(users.id, spacePosts.authorId))
        .orderBy(desc(spacePosts.createdAt))
        .limit(30),
      db
        .select({
          id: spaceComments.id,
          postId: spaceComments.postId,
          body: spaceComments.body,
          identity: spaceComments.identity,
          aliasName: spaceComments.aliasName,
          handle: spaceComments.handle,
          hidden: spaceComments.hidden,
          createdAt: spaceComments.createdAt,
          slug: spaces.slug,
          spaceName: spaces.name,
          username: users.username,
          name: users.name,
        })
        .from(spaceComments)
        .innerJoin(spacePosts, eq(spacePosts.id, spaceComments.postId))
        .innerJoin(spaces, eq(spaces.id, spacePosts.spaceId))
        .innerJoin(users, eq(users.id, spaceComments.authorId))
        .orderBy(desc(spaceComments.createdAt))
        .limit(30),
    ]);
    const shown = (r: {
      identity: "alias" | "anonymous";
      aliasName: string | null;
      handle: string | null;
    }) =>
      r.identity === "anonymous"
        ? (r.handle ?? "Anonymous")
        : `@${r.aliasName ?? "member"}`;
    return [
      ...posts.map((p) => ({
        kind: "post" as const,
        id: p.id,
        postId: p.id,
        space: { slug: p.slug, name: p.spaceName },
        text: p.title,
        shownAs: shown(p),
        identity: p.identity,
        author: { username: p.username, name: p.name },
        hidden: p.hidden,
        createdAt: p.createdAt.toISOString(),
      })),
      ...comments.map((c) => ({
        kind: "comment" as const,
        id: c.id,
        postId: c.postId,
        space: { slug: c.slug, name: c.spaceName },
        text: excerpt(c.body, 160),
        shownAs: shown(c),
        identity: c.identity,
        author: { username: c.username, name: c.name },
        hidden: c.hidden,
        createdAt: c.createdAt.toISOString(),
      })),
    ]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 40);
  }
);
