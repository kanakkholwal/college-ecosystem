import { createServerFn } from "@tanstack/react-start";
import { ROLES_ENUMS } from "~/constants";
import { and, count, eq, like } from "drizzle-orm";
import { db } from "~/db/connect";
import {
  announcements,
  comments,
  communityPosts,
  hostelStudents,
  personalAttendance,
  personalAttendanceRecords,
  pollVotes,
  polls,
  postReactions,
  roomUsageHistory,
} from "~/db/schema";
import {
  accounts,
  verifications,
  sessions,
  users,
} from "~/db/schema/auth-schema";
import { getSession } from "~/auth/server";
import { type ActionResult, fail, ok } from "~/lib/action-result";
import { liveAnnouncement, readablePoll } from "./content.rows";

/** Deletes a user and everything they own. Admins only, and never their own account. */
const deleteUserResourcesByIdServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [userId] }): Promise<ActionResult<null>> => {
    // Matches the better-auth admin plugin's adminRole, which gates removeUser.
    const session = await getSession();
    if (session?.user.role !== ROLES_ENUMS.ADMIN) return fail("Unauthorized");
    if (session.user.id === userId) {
      return fail("You cannot delete your own account");
    }
    try {
      await db.transaction(async (tx) => {
        // Polls store the author's username, not the id, so read it before the row is gone.
        const [target] = await tx
          .select({ username: users.username })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1);
        // Reactions and votes on the deleted posts and polls go with them through ON DELETE CASCADE.
        await tx.delete(postReactions).where(eq(postReactions.userId, userId));
        await tx
          .delete(communityPosts)
          .where(eq(communityPosts.authorId, userId));
        await tx.delete(pollVotes).where(eq(pollVotes.userId, userId));
        if (target) {
          await tx.delete(polls).where(eq(polls.createdBy, target.username));
        }
        await tx
          .delete(announcements)
          .where(eq(announcements.createdById, userId));
        // Cascades to the student's outpasses and room membership.
        await tx
          .delete(hostelStudents)
          .where(eq(hostelStudents.userId, userId));
        await tx
          .delete(personalAttendanceRecords)
          .where(eq(personalAttendanceRecords.userId, userId));
        await tx
          .delete(personalAttendance)
          .where(eq(personalAttendance.userId, userId));
        await tx
          .delete(roomUsageHistory)
          .where(eq(roomUsageHistory.userId, userId));
        await tx.delete(sessions).where(eq(sessions.userId, userId));
        await tx.delete(accounts).where(eq(accounts.userId, userId));
        // better-auth keeps user-tied tokens (password reset, delete account) with value = user id.
        await tx.delete(verifications).where(eq(verifications.value, userId));
        await tx.delete(users).where(eq(users.id, userId));
      });
    } catch (error) {
      console.error("Error deleting user:", error);
      return fail("Failed to delete user resources");
    }
    return ok(null);
  });

export const deleteUserResourcesById = async (userId: string) => {
  const result = await deleteUserResourcesByIdServerFn({ data: [userId] });
  return result;
};

const getUserPlatformActivitiesServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, string])
  .handler(async ({ data: [userId, username] }) => {
    try {
      const countOf = async (query: Promise<{ total: number }[]>) =>
        (await query)[0]?.total ?? 0;
      const activitiesPromise = [
        countOf(
          db
            .select({ total: count() })
            .from(polls)
            .where(and(eq(polls.createdBy, username), readablePoll))
        ),
        countOf(
          db
            .select({ total: count() })
            .from(announcements)
            .where(and(eq(announcements.createdById, userId), liveAnnouncement))
        ),
        countOf(
          db
            .select({ total: count() })
            .from(communityPosts)
            .where(eq(communityPosts.authorId, userId))
        ),
        // Fuma comments on community posts; the old Mongo comments collection was never used.
        countOf(
          db
            .select({ total: count() })
            .from(comments)
            .where(
              and(
                eq(comments.author, userId),
                like(comments.page, "community.posts.%")
              )
            )
        ),
      ];
      // allSettled, not all: one failing count must not zero out the other three.
      const results = await Promise.allSettled(activitiesPromise);
      const [
        pollsCount,
        announcementsCount,
        communityPostsCount,
        communityCommentsCount,
      ] = results.map((result, index) => {
        if (result.status === "fulfilled") return result.value;
        console.error(`Activity count ${index} failed:`, result.reason);
        return 0;
      });
      return {
        pollsCount,
        announcementsCount,
        communityPostsCount,
        communityCommentsCount,
      };
    } catch (error) {
      console.error("Failed to fetch user activities:", error);
      return {
        pollsCount: 0,
        announcementsCount: 0,
        communityPostsCount: 0,
        communityCommentsCount: 0,
      };
    }
  });

export const getUserPlatformActivities = async (
  userId: string,
  username: string
) => {
  const result = await getUserPlatformActivitiesServerFn({
    data: [userId, username],
  });
  return result;
};
