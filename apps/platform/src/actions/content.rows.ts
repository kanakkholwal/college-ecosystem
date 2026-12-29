import { sql } from "drizzle-orm";
import type { RELATED_FOR_TYPES } from "~/constants/common.announcement";
import type { rawEventsSchemaType } from "~/constants/common.events";
import {
  announcements,
  type EventRow,
  type TimetableRow,
  type TimetableSchedule,
} from "~/db/schema";

/** Announcement shape the profile page lists; the Notice board has its own in actions/notice-board. */
export type AnnouncementTypeWithId = {
  _id: string;
  title: string;
  content: string;
  relatedFor: (typeof RELATED_FOR_TYPES)[number];
  expiresAt: Date;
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
