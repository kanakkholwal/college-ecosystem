import { createServerFn } from "@tanstack/react-start";
import { commentsPageId } from "@/components/application/community/utils";
import { count, eq, inArray, sql } from "drizzle-orm";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import { comments, communityPosts } from "~/db/schema";

/** Comment totals keyed by post id. Missing keys mean the count could not be read, not zero. */
const getCommentCountsServerFn = createServerFn({ method: "POST" })
  .validator((args: [string[]]) => args)
  .handler(async ({ data: [postIds] }): Promise<Record<string, number>> => {
    if (postIds.length === 0) return {};
    try {
      const pages = postIds.map(commentsPageId);
      const rows = await db
        .select({ page: comments.page, total: count() })
        .from(comments)
        .where(inArray(comments.page, pages))
        .groupBy(comments.page);
      const byPage = new Map(rows.map((r) => [r.page, r.total]));
      return Object.fromEntries(
        postIds.map((id) => [id, byPage.get(commentsPageId(id)) ?? 0])
      );
    } catch (err) {
      console.error("[community] comment counts failed", err);
      return {};
    }
  });

export const getCommentCounts = async (postIds: string[]) => {
  const result = await getCommentCountsServerFn({ data: [postIds] });
  return result;
};

const recordPostViewServerFn = createServerFn({ method: "POST" })
  .validator((args: [string]) => args)
  .handler(async ({ data: [postId] }) => {
    if (!isEntityId(postId)) return;
    try {
      // Setting updatedAt to itself keeps $onUpdate from treating a view as an edit.
      await db
        .update(communityPosts)
        .set({
          views: sql`${communityPosts.views} + 1`,
          updatedAt: sql`${communityPosts.updatedAt}`,
        })
        .where(eq(communityPosts.id, postId));
    } catch (err) {
      console.error("[community] view count failed", err);
    }
  });

export const recordPostView = async (postId: string) => {
  const result = await recordPostViewServerFn({ data: [postId] });
  return result;
};
