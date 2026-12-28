import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import { hostelRooms, hostelStudents, roomMembers } from "~/db/schema";
import { authorizeHostelManager, authorizeResident } from "~/lib/hostel-access";

async function GET(request: Request) {
  const roomId = new URL(request.url).searchParams.get("roomId");
  if (!roomId || !isEntityId(roomId)) {
    return Response.json({ message: "No room id provided" }, { status: 400 });
  }

  try {
    const [room] = await db
      .select()
      .from(hostelRooms)
      .where(eq(hostelRooms.id, roomId))
      .limit(1);
    if (!room) {
      return Response.json({ message: "Room not found" }, { status: 404 });
    }

    const manager = await authorizeHostelManager(room.hostelId, "id");
    if (!manager.ok) {
      const resident = await authorizeResident();
      if (!resident.ok || resident.hostel._id !== room.hostelId) {
        return Response.json(
          { message: "Forbidden" },
          { status: manager.status === 401 ? 401 : 403 }
        );
      }
    }

    const list = await db
      .select({
        _id: hostelStudents.id,
        name: hostelStudents.name,
        rollNumber: hostelStudents.rollNumber,
      })
      .from(roomMembers)
      .innerJoin(hostelStudents, eq(hostelStudents.id, roomMembers.studentId))
      .where(eq(roomMembers.roomId, room.id));
    const hostId = room.hostStudentId;
    const host = list.find((m) => m._id === hostId);

    return Response.json(
      {
        roomNumber: room.roomNumber,
        capacity: room.capacity,
        occupied_seats: room.occupiedSeats,
        isLocked: room.isLocked,
        hostStudent: host
          ? { name: host.name, rollNumber: host.rollNumber }
          : null,
        members: list.map((m) => ({
          name: m.name,
          rollNumber: m.rollNumber,
          isHost: m._id === hostId,
        })),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("room-members failed:", error);
    return Response.json(
      { message: "Failed to load room members" },
      { status: 500 }
    );
  }
}

export const Route = createFileRoute("/api/hostel/room-members")({
  server: {
    handlers: {
      GET: ({ request }) => GET(request),
    },
  },
});
