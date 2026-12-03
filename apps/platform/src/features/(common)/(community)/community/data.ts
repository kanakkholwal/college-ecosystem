import { createServerFn } from "@tanstack/react-start";
import { commentsPageId } from "@/components/application/community/utils";
import { count, inArray } from "drizzle-orm";
import { db } from "~/db/connect";
import { isObjectIdString } from "~/constants/hostel_n_outpass";
import { comments } from "~/db/schema";
import dbConnect from "~/lib/dbConnect";
import CommunityPost from "~/models/community";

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
    if (!isObjectIdString(postId)) return;
    try {
      await dbConnect();
      await CommunityPost.updateOne(
        { _id: postId },
        { $inc: { views: 1 } },
        { timestamps: false }
      );
    } catch (err) {
      console.error("[community] view count failed", err);
    }
  });

export const recordPostView = async (postId: string) => {
  const result = await recordPostViewServerFn({ data: [postId] });
  return result;
};
