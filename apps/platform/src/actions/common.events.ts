import { invalidateRouter } from "~/lib/router-ref";
import { createServerFn } from "@tanstack/react-start";
import { and, asc, eq, gte, ilike, lte, or, sql } from "drizzle-orm";

import { getCurrentSession, isAdminLike } from "~/auth/guards";
import type { rawEventsSchemaType } from "~/constants/common.events";
import { newEventSchema, rawEventsSchema } from "~/constants/common.events";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import { events } from "~/db/schema";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import { type EventJSONType, toEvent } from "./content.rows";

export type { EventJSONType } from "./content.rows";

const NOT_ADMIN = "Only admins can change events";
const NOT_FOUND = "Event not found or already deleted";

// Every key is written, so an edit that clears the end date or location clears it in the row.
function toEventValues(data: rawEventsSchemaType) {
  return {
    title: data.title,
    description: data.description,
    links: data.links ?? [],
    time: data.time,
    endDate: data.endDate ?? null,
    eventType: data.eventType,
    location: data.location ?? null,
  };
}

async function requireAdmin() {
  const session = await getCurrentSession();
  if (!isAdminLike(session?.user)) throw new UserFacingError(NOT_ADMIN);
}

const createNewEventServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [rawEventsSchemaType])
  .handler(
    async ({ data: [newEvent] }): Promise<ActionResult<EventJSONType>> => {
      return runAction("The event couldn't be saved. Try again.", async () => {
        await requireAdmin();
        const validatedEvent = newEventSchema.safeParse(newEvent);
        if (!validatedEvent.success) {
          throw new UserFacingError(validatedEvent.error.issues[0].message);
        }
        const [event] = await db
          .insert(events)
          .values(toEventValues(validatedEvent.data))
          .returning();
        return toEvent(event);
      });
    }
  );

export const createNewEvent = async (newEvent: rawEventsSchemaType) => {
  await invalidateRouter();
  const result = await createNewEventServerFn({ data: [newEvent] });
  return result;
};

const saveNewEventsServerFn = createServerFn({ method: "POST" })
  .validator((args: [rawEventsSchemaType[]]) => args)
  .handler(
    async ({ data: [newEvents] }): Promise<ActionResult<EventJSONType[]>> => {
      return runAction("The events couldn't be saved. Try again.", async () => {
        await requireAdmin();
        const validatedEvents = rawEventsSchema.array().safeParse(newEvents);
        if (!validatedEvents.success) {
          throw new UserFacingError(validatedEvents.error.issues[0].message);
        }
        if (validatedEvents.data.length === 0) return [];
        const rows = await db
          .insert(events)
          .values(validatedEvents.data.map(toEventValues))
          .returning();
        return rows.map(toEvent);
      });
    }
  );

export const saveNewEvents = async (newEvents: rawEventsSchemaType[]) => {
  await invalidateRouter();
  const result = await saveNewEventsServerFn({ data: [newEvents] });
  return result;
};

interface GroupedEvents {
  day: Date;
  events: EventJSONType[];
}

type getEventsQuery = {
  query?: string;
  from?: Date | string;
  to?: Date | string;
};

const getEventsServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as getEventsQuery)
  .handler(async ({ data }): Promise<GroupedEvents[]> => {
    const { query = "", from = new Date(0), to = new Date() } = data;

    try {
      const conditions = [];
      if (query) {
        // The query comes from a public URL; escape LIKE wildcards so they match literally.
        const pattern = `%${query.slice(0, 100).replace(/[\\%_]/g, "\\$&")}%`;
        conditions.push(
          or(ilike(events.title, pattern), ilike(events.description, pattern))
        );
      }

      // Overlap: the event starts before the range ends and ends (or, without an end, starts) after it begins.
      const fromDate = from ? new Date(from) : null;
      const toDate = to ? new Date(to) : null;
      if (fromDate && !Number.isNaN(fromDate.getTime())) {
        conditions.push(
          or(gte(events.time, fromDate), gte(events.endDate, fromDate))
        );
      }
      if (toDate && !Number.isNaN(toDate.getTime())) {
        conditions.push(lte(events.time, toDate));
      }

      // Midnight in IST of the event's start, as a UTC instant.
      const day = sql<string>`date_trunc('day', ${events.time} at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'`;
      const rows = await db
        .select({ event: events, day })
        .from(events)
        .where(and(...conditions))
        .orderBy(asc(day), asc(events.time));

      const groups: GroupedEvents[] = [];
      for (const row of rows) {
        const dayStart = new Date(row.day);
        const last = groups.at(-1);
        if (last && last.day.getTime() === dayStart.getTime()) {
          last.events.push(toEvent(row.event));
        } else {
          groups.push({ day: dayStart, events: [toEvent(row.event)] });
        }
      }
      return groups;
    } catch (err) {
      console.error("getEvents failed", err);
      throw err;
    }
  });

export const getEvents = async (args: getEventsQuery) => {
  const result = await getEventsServerFn({ data: args });
  return result;
};

const getEventByIdServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [eventId] }): Promise<EventJSONType | null> => {
    if (!isEntityId(eventId)) return null;
    try {
      const [event] = await db
        .select()
        .from(events)
        .where(eq(events.id, eventId))
        .limit(1);
      return event ? toEvent(event) : null;
    } catch (err) {
      console.error("getEventById failed", err);
      throw err;
    }
  });

export const getEventById = async (eventId: string) => {
  const result = await getEventByIdServerFn({ data: [eventId] });
  return result;
};

const updateEventServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, rawEventsSchemaType])
  .handler(
    async ({
      data: [eventId, updatedData],
    }): Promise<ActionResult<EventJSONType>> => {
      return runAction("The event couldn't be saved. Try again.", async () => {
        await requireAdmin();
        const validatedEvent = rawEventsSchema.safeParse(updatedData);
        if (!validatedEvent.success) {
          throw new UserFacingError(validatedEvent.error.issues[0].message);
        }
        if (!isEntityId(eventId)) throw new UserFacingError(NOT_FOUND);
        const [result] = await db
          .update(events)
          .set(toEventValues(validatedEvent.data))
          .where(eq(events.id, eventId))
          .returning();
        if (!result) throw new UserFacingError(NOT_FOUND);
        return toEvent(result);
      });
    }
  );

export const updateEvent = async (
  eventId: string,
  updatedData: rawEventsSchemaType
) => {
  await invalidateRouter();
  const result = await updateEventServerFn({ data: [eventId, updatedData] });
  return result;
};

const deleteEventServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [eventId] }): Promise<ActionResult<string>> => {
    return runAction("The event couldn't be deleted. Try again.", async () => {
      await requireAdmin();
      if (!isEntityId(eventId)) throw new UserFacingError(NOT_FOUND);
      const deleted = await db
        .delete(events)
        .where(eq(events.id, eventId))
        .returning({ id: events.id });
      if (deleted.length === 0) throw new UserFacingError(NOT_FOUND);
      return "Event deleted successfully";
    });
  });

export const deleteEvent = async (eventId: string) => {
  await invalidateRouter();
  const result = await deleteEventServerFn({ data: [eventId] });
  return result;
};
