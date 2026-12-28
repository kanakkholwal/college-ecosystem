import { createServerFn } from "@tanstack/react-start";
import { invalidateRouter } from "~/lib/router-ref";

import { ROLES_ENUMS } from "~/constants";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getCurrentSession } from "~/auth/guards";
import { getSession } from "~/auth/server";
import {
  CATEGORY_TYPES,
  type RawCommunityPostType,
  rawCommunityPostSchema,
} from "~/constants/common.community";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import {
  comments,
  communityPosts,
  type POST_REACTIONS,
  postReactions,
  rates,
  users,
} from "~/db/schema";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import {
  type CommunityPostTypeWithId,
  loadReactions,
  postListColumns,
  toPost,
  toPostsWithReactions,
} from "./content.rows";

export type { CommunityPostTypeWithId } from "./content.rows";

const MAX_PAGE_SIZE = 50;
const POST_NOT_FOUND = "Post not found";

function normalisePost(data: Partial<RawCommunityPostType>) {
  if (data.category && data.category !== "departmental") {
    return { ...data, subCategory: null };
  }
  return data;
}

function toPostValues(data: Partial<RawCommunityPostType>) {
  const { content_json, ...fields } = normalisePost(data);
  return content_json === undefined
    ? fields
    : { ...fields, contentJson: content_json as Record<string, unknown> };
}

async function findPost(id: string) {
  const [post] = await db
    .select()
    .from(communityPosts)
    .where(eq(communityPosts.id, id))
    .limit(1);
  return post;
}

const createPostServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [RawCommunityPostType])
  .handler(async ({ data: [postData] }): Promise<ActionResult<string>> => {
    return runAction("Failed to create post", async () => {
      const session = await getCurrentSession();
      if (!session) {
        throw new UserFacingError("You need to be logged in to create a post");
      }
      // Validated here too: a server action is a public endpoint, not just the form's submit handler.
      const parsed = rawCommunityPostSchema.safeParse(postData);
      if (!parsed.success) {
        throw new UserFacingError(
          "Check the title, body and community, then try again"
        );
      }

      await db.insert(communityPosts).values({
        ...toPostValues(parsed.data),
        title: parsed.data.title,
        content: parsed.data.content,
        category: parsed.data.category,
        authorId: session.user.id,
        authorName: session.user.name,
        authorUsername: session.user.username,
      });
      return "Post created successfully";
    });
  });

export const createPost = async (postData: RawCommunityPostType) => {
  const result = await createPostServerFn({ data: [postData] });
  await invalidateRouter();
  return result;
};

const getPostsByCategoryServerFn = createServerFn({ method: "POST" })
  .validator(
    (args: unknown) => args as [string, number, number, "recent" | "popular"]
  )
  .handler(
    async ({
      data: [category, page, limit, sort],
    }): Promise<CommunityPostTypeWithId[]> => {
      const isAll = category === "all";
      if (!isAll && !(CATEGORY_TYPES as readonly string[]).includes(category)) {
        return [];
      }
      const safePage = Math.max(1, Math.floor(Number(page)) || 1);
      const safeLimit = Math.min(
        MAX_PAGE_SIZE,
        Math.max(1, Math.floor(Number(limit)) || 10)
      );

      try {
        const rows = await db
          .select(postListColumns)
          .from(communityPosts)
          .where(isAll ? undefined : eq(communityPosts.category, category))
          .orderBy(
            ...(sort === "popular"
              ? [desc(communityPosts.views), desc(communityPosts.createdAt)]
              : [desc(communityPosts.createdAt)])
          )
          .offset((safePage - 1) * safeLimit)
          .limit(safeLimit);
        return toPostsWithReactions(rows);
      } catch (err) {
        console.error(err);
        throw new Error("Failed to fetch posts");
      }
    }
  );

export const getPostsByCategory = async (
  category: string,
  page: number,
  limit: number,
  sort: "recent" | "popular" = "recent"
) => {
  const result = await getPostsByCategoryServerFn({
    data: [category, page, limit, sort],
  });
  return result;
};

/** Reads one post. `cached: false` also counts a view. Returns null for unknown or malformed ids. */
const getPostByIdServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, boolean])
  .handler(
    async ({ data: [id, cached] }): Promise<CommunityPostTypeWithId | null> => {
      if (!isEntityId(id)) return null;
      try {
        const post = cached
          ? await findPost(id)
          : (
              await db
                .update(communityPosts)
                // Setting updatedAt to itself keeps $onUpdate from treating a view as an edit.
                .set({
                  views: sql`${communityPosts.views} + 1`,
                  updatedAt: sql`${communityPosts.updatedAt}`,
                })
                .where(eq(communityPosts.id, id))
                .returning()
            )[0];
        if (!post) return null;
        const reactions = await loadReactions([id]);
        return toPost(post, reactions.get(id));
      } catch (err) {
        console.error(err);
        throw new Error("Failed to fetch post");
      }
    }
  );

export const getPostById = async (id: string, cached: boolean) => {
  const result = await getPostByIdServerFn({ data: [id, cached] });
  return result;
};

type EditablePostFields = Partial<
  Pick<
    CommunityPostTypeWithId,
    "title" | "content" | "content_json" | "category" | "subCategory"
  >
>;

type UpdateAction =
  | { type: "toggleLike" }
  | { type: "toggleSave" }
  | { type: "edit"; data: EditablePostFields };

const updatePostServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, UpdateAction])
  .handler(
    async ({
      data: [id, action],
    }): Promise<ActionResult<CommunityPostTypeWithId>> => {
      return runAction("Couldn't update the post. Try again.", async () => {
        const session = await getSession();
        if (!session) {
          throw new UserFacingError(
            "You need to be logged in to update a post"
          );
        }
        if (!isEntityId(id)) throw new UserFacingError(POST_NOT_FOUND);

        let post = await findPost(id);
        if (!post) throw new UserFacingError(POST_NOT_FOUND);

        switch (action.type) {
          case "toggleLike":
          case "toggleSave": {
            const kind: (typeof POST_REACTIONS)[number] =
              action.type === "toggleLike" ? "like" : "save";
            const mine = and(
              eq(postReactions.postId, id),
              eq(postReactions.userId, session.user.id),
              eq(postReactions.kind, kind)
            );
            // Delete-or-insert on the (post, user, kind) key, so concurrent toggles can't duplicate a row.
            const removed = await db
              .delete(postReactions)
              .where(mine)
              .returning({ postId: postReactions.postId });
            if (removed.length === 0) {
              await db
                .insert(postReactions)
                .values({ postId: id, userId: session.user.id, kind })
                .onConflictDoNothing();
            }
            break;
          }

          case "edit": {
            if (
              post.authorId !== session.user.id &&
              session.user.role !== ROLES_ENUMS.ADMIN
            ) {
              throw new UserFacingError(
                "You are not authorized to edit this post"
              );
            }
            // Schema parse strips unknown keys, so callers can't overwrite author, likes or views.
            const parsed = rawCommunityPostSchema
              .partial()
              .safeParse(action.data);
            if (!parsed.success) throw new UserFacingError("Invalid post data");
            const values = toPostValues(parsed.data);
            if (Object.values(values).some((v) => v !== undefined)) {
              [post] = await db
                .update(communityPosts)
                .set(values)
                .where(eq(communityPosts.id, id))
                .returning();
              if (!post) throw new UserFacingError(POST_NOT_FOUND);
            }
            break;
          }

          default:
            throw new UserFacingError("Unknown update action");
        }

        const reactions = await loadReactions([id]);
        return toPost(post, reactions.get(id));
      });
    }
  );

export const updatePost = async (id: string, action: UpdateAction) => {
  const result = await updatePostServerFn({ data: [id, action] });
  await invalidateRouter();
  return result;
};

const deletePostServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [id] }): Promise<ActionResult<string>> => {
    return runAction("Failed to delete post", async () => {
      const session = await getCurrentSession();
      if (!session) {
        throw new UserFacingError("You need to be logged in to update a post");
      }
      if (!isEntityId(id)) throw new UserFacingError(POST_NOT_FOUND);

      const post = await findPost(id);
      if (!post) throw new UserFacingError(POST_NOT_FOUND);

      if (
        post.authorId !== session.user.id &&
        session.user.role !== ROLES_ENUMS.ADMIN
      ) {
        throw new UserFacingError("You are not authorized to delete this post");
      }
      // Reactions go with the post through ON DELETE CASCADE.
      await db.transaction(async (tx) => {
        await tx.delete(communityPosts).where(eq(communityPosts.id, id));
        // Comments are Fuma threads keyed by page id.
        const page = `community.posts.${id}`;
        const thread = await tx
          .select({ id: comments.id })
          .from(comments)
          .where(eq(comments.page, page));
        if (thread.length > 0) {
          await tx.delete(rates).where(
            inArray(
              rates.commentId,
              thread.map((c) => c.id)
            )
          );
          await tx.delete(comments).where(eq(comments.page, page));
        }
      });
      return "Post deleted successfully";
    });
  });

export const deletePost = async (id: string) => {
  const result = await deletePostServerFn({ data: [id] });
  await invalidateRouter();
  return result;
};

type ActivityUser = {
  id: string;
  name: string;
  username: string;
  image: string | null;
};

const getPostActivityServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(
    async ({
      data: [id],
    }): Promise<
      ActionResult<{ likedBy: ActivityUser[]; savedBy: ActivityUser[] }>
    > => {
      return runAction("Failed to fetch post stats", async () => {
        const session = await getCurrentSession();
        if (!session) throw new UserFacingError("Sign in to see post activity");
        if (!isEntityId(id)) throw new UserFacingError(POST_NOT_FOUND);
        const [post] = await db
          .select({ authorId: communityPosts.authorId })
          .from(communityPosts)
          .where(eq(communityPosts.id, id))
          .limit(1);
        if (!post) throw new UserFacingError(POST_NOT_FOUND);
        // Bookmarks are private: only the author and admins see who saved a post.
        const canSeeSaves =
          post.authorId === session.user.id ||
          session.user.role === ROLES_ENUMS.ADMIN;

        const rows = await db
          .select({
            kind: postReactions.kind,
            id: users.id,
            name: users.name,
            username: users.username,
            image: users.image,
          })
          .from(postReactions)
          .innerJoin(users, eq(users.id, postReactions.userId))
          .where(
            and(
              eq(postReactions.postId, id),
              canSeeSaves ? undefined : eq(postReactions.kind, "like")
            )
          )
          .orderBy(asc(postReactions.createdAt));
        const likedBy: ActivityUser[] = [];
        const savedBy: ActivityUser[] = [];
        for (const { kind, ...user } of rows) {
          (kind === "like" ? likedBy : savedBy).push(user);
        }
        return { likedBy, savedBy };
      });
    }
  );

export const getPostActivity = async (id: string) => {
  const result = await getPostActivityServerFn({ data: [id] });
  return result;
};
