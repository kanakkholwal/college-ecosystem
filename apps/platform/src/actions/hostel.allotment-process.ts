import { createServerFn } from "@tanstack/react-start";
import { invalidateRouter } from "~/lib/router-ref";

import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  not,
  or,
  sql,
} from "drizzle-orm";
import z from "zod";
import {
  ALLOTMENT_STATUSES,
  type AllotmentStatus,
  SLOT_CAPACITY,
  SLOT_DURATION,
  SLOT_TIME_GAP,
} from "~/constants/hostel.allotment-process";
import { db } from "~/db/connect";
import { entityIdSchema, isEntityId } from "~/db/ids";
import {
  allotmentSlots,
  appState,
  hostelRooms,
  hostelStudents,
  roomMembers,
} from "~/db/schema";
import {
  type ActionResult,
  fail,
  ok,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import {
  authorizeHostelManager,
  authorizeResident,
  type HostelerLean,
} from "~/lib/hostel-access";
import { isUniqueViolation } from "~/lib/pg-errors";
import { orgConfig } from "~/project.config";
import type { HostelRoomJson } from "~/types/hostel";

const ROOM_NOT_FOUND = "Room not found";

// --- Process state ---

const allotmentProcessSchema = z.object({
  status: z.enum(ALLOTMENT_STATUSES),
  hostelId: entityIdSchema,
});
type AllotmentProcess = z.infer<typeof allotmentProcessSchema>;

const processKey = (hostelId: string) => `allotment-process-${hostelId}`;

// Lives in app_state so it survives restarts. An unreadable store reads as "waiting", so nobody
// can pick rooms while state is unknown.
async function readProcess(
  hostelId: string
): Promise<AllotmentProcess & { notice: string | null }> {
  let notice = "No saved status was found, so selection is treated as Waiting.";
  try {
    const [row] = await db
      .select({ value: appState.value })
      .from(appState)
      .where(
        and(
          eq(appState.key, processKey(hostelId)),
          or(isNull(appState.expiresAt), gt(appState.expiresAt, sql`now()`))
        )
      )
      .limit(1);
    const parsed = allotmentProcessSchema.safeParse(row?.value);
    if (parsed.success) return { ...parsed.data, notice: null };
  } catch (err) {
    console.error("readProcess failed", err);
    notice =
      "The status store is unreachable, so selection is treated as Waiting for everyone until it recovers.";
  }
  return { status: "waiting", hostelId, notice };
}

async function writeProcess(process: AllotmentProcess) {
  await db
    .insert(appState)
    .values({ key: processKey(process.hostelId), value: process })
    .onConflictDoUpdate({
      target: appState.key,
      set: { value: process, expiresAt: null, updatedAt: new Date() },
    });
}

/** `notice` explains a fallback to "waiting" when no status could be read. */
const getAllotmentProcessServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(
    async ({
      data: [hostelId],
    }): Promise<ActionResult<AllotmentProcess & { notice: string | null }>> => {
      return runAction("Couldn't load the allotment status", async () => {
        const manager = await authorizeHostelManager(hostelId, "id");
        if (!manager.ok) {
          const resident = await authorizeResident();
          if (!resident.ok || resident.hostel._id !== hostelId) {
            throw new UserFacingError("Unauthorized");
          }
        }
        return readProcess(hostelId);
      });
    }
  );

export const getAllotmentProcess = async (hostelId: string) => {
  const result = await getAllotmentProcessServerFn({ data: [hostelId] });
  return result;
};

const updateAllotmentProcessServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, AllotmentProcess])
  .handler(
    async ({
      data: [hostelId, payload],
    }): Promise<ActionResult<AllotmentProcess>> => {
      return runAction("Couldn't save the status. Try again.", async () => {
        const access = await authorizeHostelManager(hostelId, "id");
        if (!access.ok) throw new UserFacingError(access.error);
        const parsed = allotmentProcessSchema.safeParse({
          ...payload,
          hostelId,
        });
        if (!parsed.success) throw new UserFacingError("Invalid payload");
        await writeProcess(parsed.data);
        return parsed.data;
      });
    }
  );

export const updateAllotmentProcess = async (
  hostelId: string,
  payload: AllotmentProcess
) => {
  const result = await updateAllotmentProcessServerFn({
    data: [hostelId, payload],
  });
  await invalidateRouter();
  return result;
};

// --- Slots ---

const distributeSlotsServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(
    async ({
      data: [hostelId],
    }): Promise<
      ActionResult<{ slots: number; students: number; message: string }>
    > => {
      return runAction("Couldn't generate slots", async () => {
        const access = await authorizeHostelManager(hostelId, "id");
        if (!access.ok) throw new UserFacingError(access.error);
        // Highest CGPI picks first.
        const students = await db
          .select({ email: hostelStudents.email })
          .from(hostelStudents)
          .where(eq(hostelStudents.hostelId, access.hostel._id))
          .orderBy(desc(hostelStudents.cgpi), asc(hostelStudents.rollNumber));
        if (students.length === 0) {
          throw new UserFacingError("Import residents before generating slots");
        }

        const start = new Date();
        start.setSeconds(0, 0);
        start.setMinutes(Math.ceil(start.getMinutes() / 30) * 30);
        const step = (SLOT_DURATION + SLOT_TIME_GAP) * 60_000;

        const slots: (typeof allotmentSlots.$inferInsert)[] = [];
        for (let i = 0; i < students.length; i += SLOT_CAPACITY) {
          const startingTime = new Date(
            start.getTime() + (i / SLOT_CAPACITY) * step
          );
          slots.push({
            startingTime,
            endingTime: new Date(
              startingTime.getTime() + SLOT_DURATION * 60_000
            ),
            allotedFor: students
              .slice(i, i + SLOT_CAPACITY)
              .map((s) => s.email),
            hostelId: access.hostel._id,
          });
        }

        await db.transaction(async (tx) => {
          await tx
            .delete(allotmentSlots)
            .where(eq(allotmentSlots.hostelId, access.hostel._id));
          await tx.insert(allotmentSlots).values(slots);
        });
        return {
          slots: slots.length,
          students: students.length,
          message: `Created ${slots.length} slots for ${students.length} residents`,
        };
      });
    }
  );

export const distributeSlots = async (hostelId: string) => {
  const result = await distributeSlotsServerFn({ data: [hostelId] });
  await invalidateRouter();
  return result;
};

export type SlotSummary = {
  _id: string;
  startingTime: string;
  endingTime: string;
  students: number;
};

const getUpcomingSlotsServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(
    async ({ data: [hostelId] }): Promise<ActionResult<SlotSummary[]>> => {
      return runAction("Couldn't load slots", async () => {
        const access = await authorizeHostelManager(hostelId, "id");
        if (!access.ok) throw new UserFacingError(access.error);
        const slots = await db
          .select({
            _id: allotmentSlots.id,
            startingTime: allotmentSlots.startingTime,
            endingTime: allotmentSlots.endingTime,
            students: sql<number>`cardinality(${allotmentSlots.allotedFor})`,
          })
          .from(allotmentSlots)
          .where(eq(allotmentSlots.hostelId, access.hostel._id))
          .orderBy(asc(allotmentSlots.startingTime));
        return slots.map((s) => ({
          ...s,
          startingTime: s.startingTime.toISOString(),
          endingTime: s.endingTime.toISOString(),
        }));
      });
    }
  );

export const getUpcomingSlots = async (hostelId: string) => {
  const result = await getUpcomingSlotsServerFn({ data: [hostelId] });
  return result;
};

// --- Rooms ---

const importRoomSchema = z.object({
  roomNumber: z.string().trim().min(1).max(20),
  capacity: z.number().int().min(1).max(7),
});

export type RoomImportRow = { roomNumber: string; capacity: number };

const addHostelRoomsServerFn = createServerFn({ method: "POST" })
  .validator((args: [string, RoomImportRow[]]) => args)
  .handler(
    async ({
      data: [hostelId, rooms],
    }): Promise<
      ActionResult<{
        added: number;
        skipped: { roomNumber: string; reason: string }[];
      }>
    > => {
      return runAction("Couldn't add rooms", async () => {
        const access = await authorizeHostelManager(hostelId, "id");
        if (!access.ok) throw new UserFacingError(access.error);
        const parsed = z.array(importRoomSchema).max(2000).safeParse(rooms);
        if (!parsed.success || parsed.data.length === 0) {
          throw new UserFacingError(
            "Every row needs a room number and a capacity from 1 to 7"
          );
        }

        const hostel = access.hostel._id;
        const existing = await db
          .select({ roomNumber: hostelRooms.roomNumber })
          .from(hostelRooms)
          .where(
            and(
              eq(hostelRooms.hostelId, hostel),
              inArray(
                hostelRooms.roomNumber,
                parsed.data.map((r) => r.roomNumber)
              )
            )
          );
        const taken = new Set(existing.map((r) => r.roomNumber));
        const seen = new Set<string>();
        const skipped: { roomNumber: string; reason: string }[] = [];
        const fresh = parsed.data.filter((room) => {
          if (taken.has(room.roomNumber)) {
            skipped.push({
              roomNumber: room.roomNumber,
              reason: "Already exists",
            });
            return false;
          }
          if (seen.has(room.roomNumber)) {
            skipped.push({
              roomNumber: room.roomNumber,
              reason: "Repeated in file",
            });
            return false;
          }
          seen.add(room.roomNumber);
          return true;
        });

        let added = 0;
        if (fresh.length) {
          // A concurrent upload can take a number between the read above and this insert.
          const saved = await db
            .insert(hostelRooms)
            .values(
              fresh.map((room) => ({
                ...room,
                hostelId: hostel,
                occupiedSeats: 0,
                isLocked: false,
              }))
            )
            .onConflictDoNothing()
            .returning({ roomNumber: hostelRooms.roomNumber });
          added = saved.length;
          const savedNumbers = new Set(saved.map((r) => r.roomNumber));
          for (const room of fresh) {
            if (!savedNumbers.has(room.roomNumber)) {
              skipped.push({
                roomNumber: room.roomNumber,
                reason: "Already exists",
              });
            }
          }
        }
        return { added, skipped };
      });
    }
  );

export const addHostelRooms = async (
  hostelId: string,
  rooms: RoomImportRow[]
) => {
  const result = await addHostelRoomsServerFn({ data: [hostelId, rooms] });
  await invalidateRouter();
  return result;
};

function toRoomJson(room: typeof hostelRooms.$inferSelect): HostelRoomJson {
  return {
    _id: room.id,
    roomNumber: room.roomNumber,
    capacity: room.capacity,
    occupied_seats: room.occupiedSeats,
    isLocked: room.isLocked,
    hostel: room.hostelId,
    ...(room.hostStudentId && { hostStudent: room.hostStudentId }),
  };
}

async function listRooms(hostelId: string) {
  const rooms = await db
    .select()
    .from(hostelRooms)
    .where(eq(hostelRooms.hostelId, hostelId));
  const collator = new Intl.Collator("en", { numeric: true });
  return rooms
    .map(toRoomJson)
    .sort((a, b) => collator.compare(a.roomNumber, b.roomNumber));
}

/** Staff of the hostel, or a resident of it. */
const getHostelRoomsServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(
    async ({ data: [hostelId] }): Promise<ActionResult<HostelRoomJson[]>> => {
      return runAction("Couldn't load rooms", async () => {
        const manager = await authorizeHostelManager(hostelId, "id");
        let id = manager.ok ? manager.hostel._id : null;
        if (!id) {
          const resident = await authorizeResident();
          if (resident.ok && resident.hostel._id === hostelId) {
            id = resident.hostel._id;
          }
        }
        if (!id) throw new UserFacingError("Unauthorized");
        return listRooms(id);
      });
    }
  );

export const getHostelRooms = async (hostelId: string) => {
  const result = await getHostelRoomsServerFn({ data: [hostelId] });
  return result;
};

const lockToggleRoomServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(
    async ({ data: [roomId] }): Promise<ActionResult<HostelRoomJson>> => {
      if (!isEntityId(roomId)) return fail(ROOM_NOT_FOUND);
      return runAction("Couldn't change the lock", async () => {
        const [room] = await db
          .select({ hostelId: hostelRooms.hostelId })
          .from(hostelRooms)
          .where(eq(hostelRooms.id, roomId))
          .limit(1);
        if (!room) throw new UserFacingError(ROOM_NOT_FOUND);
        const access = await authorizeHostelManager(room.hostelId, "id");
        if (!access.ok) throw new UserFacingError(access.error);

        const [updated] = await db
          .update(hostelRooms)
          .set({ isLocked: not(hostelRooms.isLocked) })
          .where(
            and(
              eq(hostelRooms.id, roomId),
              eq(hostelRooms.hostelId, room.hostelId)
            )
          )
          .returning();
        if (!updated) throw new UserFacingError(ROOM_NOT_FOUND);
        return toRoomJson(updated);
      });
    }
  );

export const lockToggleRoom = async (roomId: string) => {
  const result = await lockToggleRoomServerFn({ data: [roomId] });
  await invalidateRouter();
  return result;
};

// --- Student room selection ---

export type MyAllotment = {
  process: AllotmentStatus;
  hosteler: { _id: string; name: string; rollNumber: string; cgpi: number };
  hostel: { _id: string; name: string; slug: string };
  slot: { startingTime: string; endingTime: string } | null;
  hasSlots: boolean;
  eligible: boolean;
  reason: string | null;
  room: {
    _id: string;
    roomNumber: string;
    capacity: number;
    occupied: number;
    isHost: boolean;
    members: {
      name: string;
      rollNumber: string;
      isHost: boolean;
      isYou: boolean;
    }[];
  } | null;
};

async function slotFor(hostelId: string, email: string) {
  const [[slot], slotCount] = await Promise.all([
    db
      .select({
        startingTime: allotmentSlots.startingTime,
        endingTime: allotmentSlots.endingTime,
      })
      .from(allotmentSlots)
      .where(
        and(
          eq(allotmentSlots.hostelId, hostelId),
          sql`${email} = any(${allotmentSlots.allotedFor})`
        )
      )
      .orderBy(asc(allotmentSlots.startingTime))
      .limit(1),
    db.$count(allotmentSlots, eq(allotmentSlots.hostelId, hostelId)),
  ]);
  return { slot: slot ?? null, hasSlots: slotCount > 0 };
}

function eligibility(
  status: AllotmentStatus,
  slot: { startingTime: Date } | null,
  hasSlots: boolean,
  now = new Date()
) {
  if (status !== "open") return "Room selection isn't open";
  if (!hasSlots) return null;
  if (!slot) return "You aren't in any selection slot";
  if (slot.startingTime > now) return "Your slot hasn't started yet";
  return null;
}

async function roomOf(hosteler: HostelerLean) {
  const [room] = await db
    .select({
      _id: hostelRooms.id,
      roomNumber: hostelRooms.roomNumber,
      capacity: hostelRooms.capacity,
      occupied: hostelRooms.occupiedSeats,
      hostId: hostelRooms.hostStudentId,
    })
    .from(roomMembers)
    .innerJoin(hostelRooms, eq(hostelRooms.id, roomMembers.roomId))
    .where(eq(roomMembers.studentId, hosteler._id))
    .limit(1);
  if (!room) return null;
  const members = await db
    .select({
      _id: hostelStudents.id,
      name: hostelStudents.name,
      rollNumber: hostelStudents.rollNumber,
    })
    .from(roomMembers)
    .innerJoin(hostelStudents, eq(hostelStudents.id, roomMembers.studentId))
    .where(eq(roomMembers.roomId, room._id));
  const { hostId, ...rest } = room;
  return {
    ...rest,
    isHost: hostId === hosteler._id,
    members: members.map((student) => ({
      name: student.name,
      rollNumber: student.rollNumber,
      isHost: student._id === hostId,
      isYou: student._id === hosteler._id,
    })),
  };
}

/** Everything the student's room selection page needs, derived from the session. */
const getMyAllotmentServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<ActionResult<MyAllotment>> => {
    return runAction("Couldn't load your allotment", async () => {
      const access = await authorizeResident();
      if (!access.ok) throw new UserFacingError(access.error);
      const { hosteler, hostel } = access;
      const [process, { slot, hasSlots }, room] = await Promise.all([
        readProcess(hostel._id),
        slotFor(hostel._id, hosteler.email),
        roomOf(hosteler),
      ]);
      const reason = room ? null : eligibility(process.status, slot, hasSlots);
      return {
        process: process.status,
        hosteler: {
          _id: hosteler._id,
          name: hosteler.name,
          rollNumber: hosteler.rollNumber,
          cgpi: hosteler.cgpi,
        },
        hostel: {
          _id: hostel._id,
          name: hostel.name,
          slug: hostel.slug,
        },
        slot: slot
          ? {
              startingTime: slot.startingTime.toISOString(),
              endingTime: slot.endingTime.toISOString(),
            }
          : null,
        hasSlots,
        eligible: !room && reason === null,
        reason,
        room,
      };
    });
  }
);

export const getMyAllotment = async () => {
  const result = await getMyAllotmentServerFn();
  return result;
};

// Serialization failure and deadlock: a lost race, never a refusal worth logging.
const isTransient = (err: unknown) => {
  const e = (err as { cause?: unknown })?.cause ?? err;
  const code = (e as { code?: unknown })?.code;
  return code === "40001" || code === "40P01";
};
const ROOM_MEMBER_UNIQUE = "room_members_student_id_unique";

/** Joins as the session's resident (`_joinerId` is ignored); the data is the confirmation message. */
const joinRoomServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, string | undefined])
  .handler(
    async ({ data: [roomId, _joinerId] }): Promise<ActionResult<string>> => {
      const access = await authorizeResident();
      if (!access.ok) return fail(access.error);
      const { hosteler, hostel } = access;
      if (!isEntityId(roomId)) return fail(ROOM_NOT_FOUND);
      if (hosteler.banned) return fail("Banned residents can't pick rooms");

      const [process, { slot, hasSlots }] = await Promise.all([
        readProcess(hostel._id),
        slotFor(hostel._id, hosteler.email),
      ]);
      const blocked = eligibility(process.status, slot, hasSlots);
      if (blocked) return fail(blocked);

      try {
        let message = "Joined room";
        await db.transaction(async (tx) => {
          const [room] = await tx
            .select()
            .from(hostelRooms)
            .where(
              and(
                eq(hostelRooms.id, roomId),
                eq(hostelRooms.hostelId, hostel._id)
              )
            )
            .for("update");
          if (!room) throw new UserFacingError(ROOM_NOT_FOUND);
          if (room.isLocked) {
            throw new UserFacingError("This room is locked by the warden");
          }

          const [already] = await tx
            .select({ id: roomMembers.id })
            .from(roomMembers)
            .where(eq(roomMembers.studentId, hosteler._id))
            .limit(1);
          if (already) throw new UserFacingError("You already have a room");

          let occupied = room.occupiedSeats;
          let hostId = room.hostStudentId;
          if (occupied >= room.capacity) {
            const [weakest] = await tx
              .select({
                memberId: roomMembers.id,
                studentId: hostelStudents.id,
                cgpi: hostelStudents.cgpi,
                email: hostelStudents.email,
              })
              .from(roomMembers)
              .innerJoin(
                hostelStudents,
                eq(hostelStudents.id, roomMembers.studentId)
              )
              .where(eq(roomMembers.roomId, room.id))
              .orderBy(asc(hostelStudents.cgpi))
              .limit(1);
            if (!weakest || hosteler.cgpi <= weakest.cgpi) {
              throw new UserFacingError(
                "This room is full and every member has an equal or higher CGPI"
              );
            }
            await tx
              .delete(roomMembers)
              .where(eq(roomMembers.id, weakest.memberId));
            // The displaced resident goes back into the next open slot.
            const [nextSlot] = await tx
              .select({ id: allotmentSlots.id })
              .from(allotmentSlots)
              .where(
                and(
                  eq(allotmentSlots.hostelId, hostel._id),
                  gte(allotmentSlots.endingTime, new Date())
                )
              )
              .orderBy(asc(allotmentSlots.startingTime))
              .limit(1);
            if (nextSlot) {
              await tx
                .update(allotmentSlots)
                .set({
                  allotedFor: sql`array_append(${allotmentSlots.allotedFor}, ${weakest.email})`,
                })
                .where(
                  and(
                    eq(allotmentSlots.id, nextSlot.id),
                    sql`not (${weakest.email} = any(${allotmentSlots.allotedFor}))`
                  )
                );
            }
            occupied -= 1;
            if (hostId === weakest.studentId) hostId = null;
          }

          if (!hostId) {
            hostId = hosteler._id;
            message = "Joined room as host";
          } else {
            const [host] = await tx
              .select({ cgpi: hostelStudents.cgpi })
              .from(hostelStudents)
              .where(eq(hostelStudents.id, hostId))
              .limit(1);
            if (hosteler.cgpi > (host?.cgpi ?? 0)) {
              hostId = hosteler._id;
              message = "Joined room and became host";
            }
          }

          await tx
            .update(hostelRooms)
            .set({ occupiedSeats: occupied + 1, hostStudentId: hostId })
            .where(eq(hostelRooms.id, room.id));
          await tx.insert(roomMembers).values({
            studentId: hosteler._id,
            roomId: room.id,
            hostelId: hostel._id,
          });
        });
        return ok(message);
      } catch (err) {
        if (isUniqueViolation(err, ROOM_MEMBER_UNIQUE)) {
          return fail("You already have a room");
        }
        if (err instanceof UserFacingError) return fail(err.message);
        if (!isTransient(err)) console.error("joinRoom failed", err);
        return fail("Someone picked this room at the same moment. Try again.");
      }
    }
  );

export const joinRoom = async (
  roomId: string,
  _joinerId?: string | undefined
) => {
  const result = await joinRoomServerFn({ data: [roomId, _joinerId] });
  await invalidateRouter();
  return result;
};

/** The signed-in host adds roommates by roll number; `hostId` is ignored and kept for older callers. */
const addRoomMembersServerFn = createServerFn({ method: "POST" })
  .validator((args: [string, string | undefined, string[]]) => args)
  .handler(
    async ({
      data: [roomId, _hostId, members],
    }): Promise<ActionResult<string>> => {
      const access = await authorizeResident();
      if (!access.ok) return fail(access.error);
      const { hosteler, hostel } = access;
      if (!isEntityId(roomId)) return fail(ROOM_NOT_FOUND);

      const process = await readProcess(hostel._id);
      if (process.status !== "open") return fail("Room selection isn't open");

      const emails = [
        ...new Set(
          (members ?? [])
            .map((m) => m.trim().toLowerCase())
            .filter(Boolean)
            .map((m) => (m.includes("@") ? m : `${m}@${orgConfig.domain}`))
        ),
      ];
      if (emails.length === 0) return fail("Add at least one roll number");

      try {
        await db.transaction(async (tx) => {
          const [room] = await tx
            .select()
            .from(hostelRooms)
            .where(
              and(
                eq(hostelRooms.id, roomId),
                eq(hostelRooms.hostelId, hostel._id)
              )
            )
            .for("update");
          if (!room) throw new UserFacingError(ROOM_NOT_FOUND);
          if (room.isLocked) {
            throw new UserFacingError("This room is locked by the warden");
          }
          if (room.hostStudentId !== hosteler._id) {
            throw new UserFacingError("Only the room host can add roommates");
          }
          if (room.occupiedSeats + emails.length > room.capacity) {
            throw new UserFacingError(
              `Only ${room.capacity - room.occupiedSeats} seats are left in this room`
            );
          }

          const students = await tx
            .select({ id: hostelStudents.id, email: hostelStudents.email })
            .from(hostelStudents)
            .where(
              and(
                inArray(hostelStudents.email, emails),
                eq(hostelStudents.hostelId, hostel._id)
              )
            );
          const found = new Set(students.map((s) => s.email.toLowerCase()));
          const missing = emails.filter((e) => !found.has(e));
          if (missing.length) {
            throw new UserFacingError(
              `Not residents of ${hostel.name}: ${missing.map((e) => e.split("@")[0]).join(", ")}`
            );
          }
          const placed = await tx
            .select({ name: hostelStudents.name })
            .from(roomMembers)
            .innerJoin(
              hostelStudents,
              eq(hostelStudents.id, roomMembers.studentId)
            )
            .where(
              inArray(
                roomMembers.studentId,
                students.map((s) => s.id)
              )
            );
          if (placed.length) {
            throw new UserFacingError(
              `Already in a room: ${placed.map((p) => p.name).join(", ")}`
            );
          }

          await tx.insert(roomMembers).values(
            students.map((s) => ({
              studentId: s.id,
              roomId: room.id,
              hostelId: hostel._id,
            }))
          );
          await tx
            .update(hostelRooms)
            .set({ occupiedSeats: room.occupiedSeats + students.length })
            .where(eq(hostelRooms.id, room.id));
        });
        return ok("Roommates added");
      } catch (err) {
        if (isUniqueViolation(err, ROOM_MEMBER_UNIQUE)) {
          return fail("One of these roommates already has a room");
        }
        if (err instanceof UserFacingError) return fail(err.message);
        if (!isTransient(err)) console.error("addRoomMembers failed", err);
        return fail("The room changed while saving. Try again.");
      }
    }
  );

export const addRoomMembers = async (
  roomId: string,
  _hostId: string | undefined,
  members: string[]
) => {
  const result = await addRoomMembersServerFn({
    data: [roomId, _hostId, members],
  });
  await invalidateRouter();
  return result;
};
