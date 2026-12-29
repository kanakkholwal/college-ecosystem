import { createServerFn } from "@tanstack/react-start";
import { and, count, eq } from "drizzle-orm";
import { getSession } from "~/auth/server";
import { ROLES_ENUMS } from "~/constants";
import { db } from "~/db/connect";
import {
  announcements,
  hostelStudents,
  personalAttendance,
  personalAttendanceRecords,
  roomUsageHistory,
  spaceComments,
  spacePosts,
} from "~/db/schema";
import {
  accounts,
  sessions,
  users,
  verifications,
} from "~/db/schema/auth-schema";
import { type ActionResult, fail, ok } from "~/lib/action-result";
import { liveAnnouncement } from "./content.rows";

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
        // Spaces posts, comments, votes and bans go with the user row through ON DELETE CASCADE.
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
  .handler(async ({ data: [userId] }) => {
    try {
      const countOf = async (query: Promise<{ total: number }[]>) =>
        (await query)[0]?.total ?? 0;
      // Seen only on the user's own dashboard and by admins; Spaces counts never reach a profile.
      const activitiesPromise = [
        countOf(
          db
            .select({ total: count() })
            .from(spacePosts)
            .where(
              and(eq(spacePosts.authorId, userId), eq(spacePosts.kind, "poll"))
            )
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
            .from(spacePosts)
            .where(
              and(eq(spacePosts.authorId, userId), eq(spacePosts.kind, "text"))
            )
        ),
        countOf(
          db
            .select({ total: count() })
            .from(spaceComments)
            .where(eq(spaceComments.authorId, userId))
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
