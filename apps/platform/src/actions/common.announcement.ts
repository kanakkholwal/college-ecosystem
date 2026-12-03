import { createServerFn } from "@tanstack/react-start";
import { invalidateRouter } from "~/lib/router-ref";
import dbConnect from "src/lib/dbConnect";
import { getCurrentSession } from "~/auth/guards";
import { ROLES_ENUMS } from "~/constants";
import {
  type RawAnnouncementType,
  rawAnnouncementSchema,
} from "~/constants/common.announcement";
import { isObjectIdString } from "~/constants/hostel_n_outpass";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import Announcement, {
  type AnnouncementTypeWithId,
} from "~/models/announcement";
import { serialize } from "~/utils/serialize";

const ANNOUNCEMENT_NOT_FOUND = "Announcement not found";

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
        await dbConnect();
        const announcement = new Announcement({
          ...data,
          createdBy: {
            id: session.user.id,
            name: session.user.name,
            username: session.user.username,
          },
        });
        await announcement.save();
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
      await dbConnect();
      const announcements = await Announcement.find();
      return serialize<AnnouncementTypeWithId[]>(announcements);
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
    if (!isObjectIdString(id)) return null;
    try {
      await dbConnect();
      const announcement = await Announcement.findById(id);
      return serialize<AnnouncementTypeWithId | null>(announcement);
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
        if (!isObjectIdString(id))
          throw new UserFacingError(ANNOUNCEMENT_NOT_FOUND);
        // Parsing strips unknown keys, so the client can never overwrite createdBy.
        const data = rawAnnouncementSchema.parse(announcementData);
        await dbConnect();
        const announcement = await Announcement.findById(id);
        if (!announcement) throw new UserFacingError(ANNOUNCEMENT_NOT_FOUND);
        if (
          announcement.createdBy.id !== session.user.id &&
          session.user.role !== ROLES_ENUMS.ADMIN
        ) {
          throw new UserFacingError(
            "You are not authorized to update this announcement"
          );
        }
        announcement.set(data);
        await announcement.save();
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
      if (!isObjectIdString(id))
        throw new UserFacingError(ANNOUNCEMENT_NOT_FOUND);
      await dbConnect();
      const announcement = await Announcement.findById(id);
      if (!announcement) throw new UserFacingError(ANNOUNCEMENT_NOT_FOUND);
      if (
        announcement.createdBy.id !== session.user.id &&
        session.user.role !== ROLES_ENUMS.ADMIN
      ) {
        throw new UserFacingError(
          "You are not authorized to delete this announcement"
        );
      }
      await announcement.deleteOne();
      return "Announcement deleted successfully";
    });
  });

export const deleteAnnouncement = async (id: string) => {
  const result = await deleteAnnouncementServerFn({ data: [id] });
  await invalidateRouter();
  return result;
};
