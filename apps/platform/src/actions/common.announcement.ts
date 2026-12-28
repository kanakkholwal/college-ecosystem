import { createServerFn } from "@tanstack/react-start";
import { and, asc, eq } from "drizzle-orm";
import { invalidateRouter } from "~/lib/router-ref";
import { getCurrentSession } from "~/auth/guards";
import { ROLES_ENUMS } from "~/constants";
import {
  type RawAnnouncementType,
  rawAnnouncementSchema,
} from "~/constants/common.announcement";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import { announcements } from "~/db/schema";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import {
  type AnnouncementTypeWithId,
  liveAnnouncement,
  toAnnouncement,
} from "./content.rows";

export type { AnnouncementTypeWithId } from "./content.rows";

const ANNOUNCEMENT_NOT_FOUND = "Announcement not found";

async function findLiveAnnouncement(id: string) {
  const [row] = await db
    .select()
    .from(announcements)
    .where(and(eq(announcements.id, id), liveAnnouncement))
    .limit(1);
  return row;
}

const createAnnouncementServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [RawAnnouncementType])
  .handler(
    async ({ data: [announcementData] }): Promise<ActionResult<string>> => {
      return runAction("Failed to create announcement", async () => {
        const session = await getCurrentSession();
        if (!session) {
          throw new UserFacingError(
            "You need to be logged in to create an announcement"
          );
        }
        const data = rawAnnouncementSchema.parse(announcementData);
        await db.insert(announcements).values({
          title: data.title,
          content: data.content,
          relatedFor: data.relatedFor,
          expiresAt: data.expiresAt,
          createdById: session.user.id,
          createdByName: session.user.name,
          createdByUsername: session.user.username,
        });
        return "Announcement created successfully";
      });
    }
  );

export const createAnnouncement = async (
  announcementData: RawAnnouncementType
) => {
  const result = await createAnnouncementServerFn({ data: [announcementData] });
  await invalidateRouter();
  return result;
};

const getAnnouncementsServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<AnnouncementTypeWithId[]> => {
    try {
      const rows = await db
        .select()
        .from(announcements)
        .where(liveAnnouncement)
        .orderBy(asc(announcements.createdAt));
      return rows.map(toAnnouncement);
    } catch (err) {
      console.error(err);
      throw new Error("Failed to fetch announcements");
    }
  }
);

export const getAnnouncements = async () => {
  const result = await getAnnouncementsServerFn();
  return result;
};

const getAnnouncementByIdServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [id] }): Promise<AnnouncementTypeWithId | null> => {
    if (!isEntityId(id)) return null;
    try {
      const row = await findLiveAnnouncement(id);
      return row ? toAnnouncement(row) : null;
    } catch (err) {
      console.error(err);
      throw new Error("Failed to fetch announcement");
    }
  });

export const getAnnouncementById = async (id: string) => {
  const result = await getAnnouncementByIdServerFn({ data: [id] });
  return result;
};

const updateAnnouncementServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, RawAnnouncementType])
  .handler(
    async ({ data: [id, announcementData] }): Promise<ActionResult<string>> => {
      return runAction("Failed to update announcement", async () => {
        const session = await getCurrentSession();
        if (!session) {
          throw new UserFacingError(
            "You need to be logged in to update an announcement"
          );
        }
        if (!isEntityId(id)) throw new UserFacingError(ANNOUNCEMENT_NOT_FOUND);
        // Parsing strips unknown keys, so the client can never overwrite createdBy.
        const data = rawAnnouncementSchema.parse(announcementData);
        const announcement = await findLiveAnnouncement(id);
        if (!announcement) throw new UserFacingError(ANNOUNCEMENT_NOT_FOUND);
        if (
          announcement.createdById !== session.user.id &&
          session.user.role !== ROLES_ENUMS.ADMIN
        ) {
          throw new UserFacingError(
            "You are not authorized to update this announcement"
          );
        }
        await db
          .update(announcements)
          .set({
            title: data.title,
            content: data.content,
            relatedFor: data.relatedFor,
            expiresAt: data.expiresAt,
          })
          .where(eq(announcements.id, id));
        return "Announcement updated successfully";
      });
    }
  );

export const updateAnnouncement = async (
  id: string,
  announcementData: RawAnnouncementType
) => {
  const result = await updateAnnouncementServerFn({
    data: [id, announcementData],
  });
  await invalidateRouter();
  return result;
};

const deleteAnnouncementServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [id] }): Promise<ActionResult<string>> => {
    return runAction("Failed to delete announcement", async () => {
      const session = await getCurrentSession();
      if (!session) {
        throw new UserFacingError(
          "You need to be logged in to delete an announcement"
        );
      }
      if (!isEntityId(id)) throw new UserFacingError(ANNOUNCEMENT_NOT_FOUND);
      const announcement = await findLiveAnnouncement(id);
      if (!announcement) throw new UserFacingError(ANNOUNCEMENT_NOT_FOUND);
      if (
        announcement.createdById !== session.user.id &&
        session.user.role !== ROLES_ENUMS.ADMIN
      ) {
        throw new UserFacingError(
          "You are not authorized to delete this announcement"
        );
      }
      await db.delete(announcements).where(eq(announcements.id, id));
      return "Announcement deleted successfully";
    });
  });

export const deleteAnnouncement = async (id: string) => {
  const result = await deleteAnnouncementServerFn({ data: [id] });
  await invalidateRouter();
  return result;
};
