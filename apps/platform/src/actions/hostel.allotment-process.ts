import { createServerFn } from "@tanstack/react-start";
import { invalidateRouter } from "~/lib/router-ref";

import mongoose from "mongoose";
import z from "zod";
import {
  ALLOTMENT_STATUSES,
  type AllotmentStatus,
  SLOT_CAPACITY,
  SLOT_DURATION,
  SLOT_TIME_GAP,
} from "~/constants/hostel.allotment-process";
import { isObjectIdString, objectIdSchema } from "~/constants/hostel_n_outpass";
import {
  type ActionResult,
  fail,
  ok,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import dbConnect, { startMongoSession } from "~/lib/dbConnect";
import {
  authorizeHostelManager,
  authorizeResident,
  type HostelerLean,
} from "~/lib/hostel-access";
import { isDuplicateKeyError } from "~/lib/mongo-errors";
import { isRedisAvailable, redisGet, redisSet } from "~/lib/redis";
import {
  AllotmentSlotModel,
  type HostelRoomJson,
  HostelRoomModel,
  RoomMemberModel,
} from "~/models/allotment";
import { HostelStudentModel } from "~/models/hostel_n_outpass";
import { orgConfig } from "~/project.config";
import { serialize } from "~/utils/serialize";

const ROOM_NOT_FOUND = "Room not found";

// --- Process state ---

const allotmentProcessSchema = z.object({
  status: z.enum(ALLOTMENT_STATUSES),
  hostelId: objectIdSchema,
});
type AllotmentProcess = z.infer<typeof allotmentProcessSchema>;

const processKey = (hostelId: string) => `allotment-process-${hostelId}`;

// Redis being down reads as "waiting", so nobody can pick rooms while state is unknown.
async function readProcess(
  hostelId: string
): Promise<AllotmentProcess & { notice: string | null }> {
  const stored = await redisGet<AllotmentProcess>(processKey(hostelId));
  const parsed = allotmentProcessSchema.safeParse(stored);
  if (parsed.success) return { ...parsed.data, notice: null };
  return {
    status: "waiting",
    hostelId,
    notice: isRedisAvailable()
      ? "No saved status was found (never set, or the status store didn't answer), so selection is treated as Waiting."
      : "The status store is unreachable, so selection is treated as Waiting for everyone until it recovers.",
  };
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
          if (!resident.ok || !resident.hostel._id.equals(hostelId)) {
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
        const saved = await redisSet(processKey(hostelId), parsed.data);
        if (!saved) {
          throw new UserFacingError("Couldn't save the status. Try again.");
        }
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
        const students = await HostelStudentModel.find({ hostelId })
          .select("email")
          .sort({ cgpi: -1, rollNumber: 1 })
          .lean<{ email: string }[]>();
        if (students.length === 0) {
          throw new UserFacingError("Import residents before generating slots");
        }

        const start = new Date();
        start.setSeconds(0, 0);
        start.setMinutes(Math.ceil(start.getMinutes() / 30) * 30);
        const step = (SLOT_DURATION + SLOT_TIME_GAP) * 60_000;

        const slots = [];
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

        await AllotmentSlotModel.deleteMany({ hostelId: access.hostel._id });
        await AllotmentSlotModel.insertMany(slots);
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
        const slots = await AllotmentSlotModel.find({ hostelId })
          .select("startingTime endingTime allotedFor")
          .sort({ startingTime: 1 })
          .lean<
            {
              _id: mongoose.Types.ObjectId;
              startingTime: Date;
              endingTime: Date;
              allotedFor: string[];
            }[]
          >();
        return slots.map((s) => ({
          _id: s._id.toString(),
          startingTime: s.startingTime.toISOString(),
          endingTime: s.endingTime.toISOString(),
          students: s.allotedFor.length,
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
        const existing = await HostelRoomModel.find({
          hostel,
          roomNumber: { $in: parsed.data.map((r) => r.roomNumber) },
        })
          .select("roomNumber")
          .lean<{ roomNumber: string }[]>();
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

        if (fresh.length) {
          await HostelRoomModel.insertMany(
            fresh.map((room) => ({
              ...room,
              hostel,
              occupied_seats: 0,
              isLocked: false,
            }))
          );
        }
        return { added: fresh.length, skipped };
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

async function listRooms(hostelId: mongoose.Types.ObjectId) {
  const rooms = await HostelRoomModel.find({ hostel: hostelId })
    .select("roomNumber capacity occupied_seats isLocked hostel hostStudent")
    .lean();
  const collator = new Intl.Collator("en", { numeric: true });
  return serialize<HostelRoomJson[]>(rooms).sort((a, b) =>
    collator.compare(a.roomNumber, b.roomNumber)
  );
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
          if (resident.ok && resident.hostel._id.equals(hostelId)) {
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
      if (!isObjectIdString(roomId)) return fail(ROOM_NOT_FOUND);
      return runAction("Couldn't change the lock", async () => {
        await dbConnect();
        const room = await HostelRoomModel.findById(roomId)
          .select("hostel isLocked")
          .lean<{ hostel: mongoose.Types.ObjectId; isLocked: boolean }>();
        if (!room) throw new UserFacingError(ROOM_NOT_FOUND);
        const access = await authorizeHostelManager(
          room.hostel.toString(),
          "id"
        );
        if (!access.ok) throw new UserFacingError(access.error);

        const updated = await HostelRoomModel.findOneAndUpdate(
          { _id: roomId, hostel: room.hostel },
          [{ $set: { isLocked: { $not: "$isLocked" } } }],
          { new: true }
        ).lean();
        if (!updated) throw new UserFacingError(ROOM_NOT_FOUND);
        return serialize<HostelRoomJson>(updated);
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

async function slotFor(hostelId: mongoose.Types.ObjectId, email: string) {
  const [slot, hasSlots] = await Promise.all([
    AllotmentSlotModel.findOne({ hostelId, allotedFor: email })
      .select("startingTime endingTime")
      .sort({ startingTime: 1 })
      .lean<{ startingTime: Date; endingTime: Date }>(),
    AllotmentSlotModel.exists({ hostelId }),
  ]);
  return { slot, hasSlots: !!hasSlots };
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
  const membership = await RoomMemberModel.findOne({ student: hosteler._id })
    .select("room")
    .lean<{ room: mongoose.Types.ObjectId }>();
  if (!membership) return null;
  const [room, members] = await Promise.all([
    HostelRoomModel.findById(membership.room)
      .select("roomNumber capacity occupied_seats hostStudent")
      .lean<{
        _id: mongoose.Types.ObjectId;
        roomNumber: string;
        capacity: number;
        occupied_seats: number;
        hostStudent?: mongoose.Types.ObjectId;
      }>(),
    RoomMemberModel.find({ room: membership.room })
      .populate("student", "name rollNumber")
      .lean<
        {
          student: {
            _id: mongoose.Types.ObjectId;
            name: string;
            rollNumber: string;
          } | null;
        }[]
      >(),
  ]);
  if (!room) return null;
  const hostId = room.hostStudent?.toString();
  return {
    _id: room._id.toString(),
    roomNumber: room.roomNumber,
    capacity: room.capacity,
    occupied: room.occupied_seats,
    isHost: hostId === hosteler._id.toString(),
    members: members.flatMap(({ student }) =>
      student
        ? [
            {
              name: student.name,
              rollNumber: student.rollNumber,
              isHost: student._id.toString() === hostId,
              isYou: student._id.equals(hosteler._id),
            },
          ]
        : []
    ),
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
        readProcess(hostel._id.toString()),
        slotFor(hostel._id, hosteler.email),
        roomOf(hosteler),
      ]);
      const reason = room ? null : eligibility(process.status, slot, hasSlots);
      return {
        process: process.status,
        hosteler: {
          _id: hosteler._id.toString(),
          name: hosteler.name,
          rollNumber: hosteler.rollNumber,
          cgpi: hosteler.cgpi ?? 0,
        },
        hostel: {
          _id: hostel._id.toString(),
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

// Transactions retry on these, so their raw text is never a refusal worth showing.
const TRANSIENT_TXN = /WriteConflict|Transaction/i;

/** Joins as the session's resident (`_joinerId` is ignored); the data is the confirmation message. */
const joinRoomServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string, string | undefined])
  .handler(
    async ({ data: [roomId, _joinerId] }): Promise<ActionResult<string>> => {
      const access = await authorizeResident();
      if (!access.ok) return fail(access.error);
      const { hosteler, hostel } = access;
      if (!isObjectIdString(roomId)) return fail(ROOM_NOT_FOUND);
      if (hosteler.banned) return fail("Banned residents can't pick rooms");

      const [process, { slot, hasSlots }] = await Promise.all([
        readProcess(hostel._id.toString()),
        slotFor(hostel._id, hosteler.email),
      ]);
      const blocked = eligibility(process.status, slot, hasSlots);
      if (blocked) return fail(blocked);

      await dbConnect();
      const session = await startMongoSession();
      try {
        let message = "Joined room";
        await session.withTransaction(async () => {
          const room = await HostelRoomModel.findOne({
            _id: roomId,
            hostel: hostel._id,
          }).session(session);
          if (!room) throw new UserFacingError(ROOM_NOT_FOUND);
          if (room.isLocked) {
            throw new UserFacingError("This room is locked by the warden");
          }

          const already = await RoomMemberModel.exists({
            student: hosteler._id,
          }).session(session);
          if (already) throw new UserFacingError("You already have a room");

          if (room.occupied_seats >= room.capacity) {
            const members = await RoomMemberModel.find({ room: room._id })
              .populate("student", "cgpi email")
              .session(session);
            members.sort(
              (a, b) =>
                ((a.student as { cgpi?: number })?.cgpi ?? 0) -
                ((b.student as { cgpi?: number })?.cgpi ?? 0)
            );
            const weakest = members[0];
            const weakestStudent = weakest?.student as
              | { _id: mongoose.Types.ObjectId; cgpi?: number; email: string }
              | undefined;
            if (
              !weakestStudent ||
              (hosteler.cgpi ?? 0) <= (weakestStudent.cgpi ?? 0)
            ) {
              throw new UserFacingError(
                "This room is full and every member has an equal or higher CGPI"
              );
            }
            await RoomMemberModel.deleteOne({ _id: weakest._id }).session(
              session
            );
            // The displaced resident goes back into the next open slot.
            await AllotmentSlotModel.findOneAndUpdate(
              { hostelId: hostel._id, endingTime: { $gte: new Date() } },
              { $addToSet: { allotedFor: weakestStudent.email } },
              { sort: { startingTime: 1 } }
            ).session(session);
            room.occupied_seats -= 1;
            if (room.hostStudent?.equals(weakestStudent._id)) {
              room.hostStudent = undefined;
            }
          }

          if (!room.hostStudent) {
            room.hostStudent = hosteler._id;
            message = "Joined room as host";
          } else {
            const host = await HostelStudentModel.findById(room.hostStudent)
              .select("cgpi")
              .session(session)
              .lean<{ cgpi?: number }>();
            if ((hosteler.cgpi ?? 0) > (host?.cgpi ?? 0)) {
              room.hostStudent = hosteler._id;
              message = "Joined room and became host";
            }
          }

          room.occupied_seats += 1;
          await room.save({ session });
          await RoomMemberModel.create(
            [{ student: hosteler._id, room: room._id, hostel: hostel._id }],
            { session }
          );
        });
        return ok(message);
      } catch (err) {
        if (isDuplicateKeyError(err)) return fail("You already have a room");
        if (err instanceof UserFacingError) return fail(err.message);
        if (!(err instanceof Error && TRANSIENT_TXN.test(err.message))) {
          console.error("joinRoom failed", err);
        }
        return fail("Someone picked this room at the same moment. Try again.");
      } finally {
        await session.endSession();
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
      if (!isObjectIdString(roomId)) return fail(ROOM_NOT_FOUND);

      const process = await readProcess(hostel._id.toString());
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

      await dbConnect();
      const session = await startMongoSession();
      try {
        await session.withTransaction(async () => {
          const room = await HostelRoomModel.findOne({
            _id: roomId,
            hostel: hostel._id,
          }).session(session);
          if (!room) throw new UserFacingError(ROOM_NOT_FOUND);
          if (room.isLocked) {
            throw new UserFacingError("This room is locked by the warden");
          }
          if (!room.hostStudent?.equals(hosteler._id)) {
            throw new UserFacingError("Only the room host can add roommates");
          }
          if (room.occupied_seats + emails.length > room.capacity) {
            throw new UserFacingError(
              `Only ${room.capacity - room.occupied_seats} seats are left in this room`
            );
          }

          const students = await HostelStudentModel.find({
            email: { $in: emails },
            hostelId: hostel._id,
          })
            .select("_id name email")
            .session(session)
            .lean<
              { _id: mongoose.Types.ObjectId; name: string; email: string }[]
            >();
          const found = new Set(students.map((s) => s.email.toLowerCase()));
          const missing = emails.filter((e) => !found.has(e));
          if (missing.length) {
            throw new UserFacingError(
              `Not residents of ${hostel.name}: ${missing.map((e) => e.split("@")[0]).join(", ")}`
            );
          }
          const placed = await RoomMemberModel.find({
            student: { $in: students.map((s) => s._id) },
          })
            .populate("student", "name")
            .session(session)
            .lean<{ student: { name: string } | null }[]>();
          if (placed.length) {
            throw new UserFacingError(
              `Already in a room: ${placed.map((p) => p.student?.name ?? "unknown").join(", ")}`
            );
          }

          await RoomMemberModel.insertMany(
            students.map((s) => ({
              student: s._id,
              room: room._id,
              hostel: hostel._id,
            })),
            { session }
          );
          room.occupied_seats += students.length;
          await room.save({ session });
        });
        return ok("Roommates added");
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          return fail("One of these roommates already has a room");
        }
        if (err instanceof UserFacingError) return fail(err.message);
        if (!(err instanceof Error && TRANSIENT_TXN.test(err.message))) {
          console.error("addRoomMembers failed", err);
        }
        return fail("The room changed while saving. Try again.");
      } finally {
        await session.endSession();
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
