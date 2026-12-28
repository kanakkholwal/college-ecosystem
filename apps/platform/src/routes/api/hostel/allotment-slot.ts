import { createFileRoute } from "@tanstack/react-router";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "~/db/connect";
import { allotmentSlots, hostelStudents } from "~/db/schema";
import { authorizeHostelManager } from "~/lib/hostel-access";

const timeFormat = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata",
});

async function GET(request: Request) {
  const hostelId = new URL(request.url).searchParams.get("hostelId");
  if (!hostelId) {
    return Response.json({ message: "No hostel id provided" }, { status: 400 });
  }

  const access = await authorizeHostelManager(hostelId, "id");
  if (!access.ok) {
    return Response.json({ message: access.error }, { status: access.status });
  }

  try {
    const slots = await db
      .select({
        startingTime: allotmentSlots.startingTime,
        endingTime: allotmentSlots.endingTime,
        allotedFor: allotmentSlots.allotedFor,
      })
      .from(allotmentSlots)
      .where(eq(allotmentSlots.hostelId, access.hostel._id))
      .orderBy(asc(allotmentSlots.startingTime));

    const emails = slots.flatMap((s) => s.allotedFor);
    const students = emails.length
      ? await db
          .select({
            email: hostelStudents.email,
            name: hostelStudents.name,
            rollNumber: hostelStudents.rollNumber,
          })
          .from(hostelStudents)
          .where(inArray(hostelStudents.email, emails))
      : [];
    const byEmail = new Map(students.map((s) => [s.email, s]));

    const data = slots.map((slot, index) => {
      const people = slot.allotedFor.flatMap((email) => {
        const student = byEmail.get(email);
        return student ? [student] : [];
      });
      return {
        slotNumber: index + 1,
        slotTiming: `${timeFormat.format(slot.startingTime)} to ${timeFormat.format(slot.endingTime)}`,
        slotRollNumbers: people.map((p) => p.rollNumber),
        slotNames: people.map((p) => p.name),
      };
    });

    return Response.json(
      { message: "Slots fetched", hostel: access.hostel.name, data },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("allotment-slot failed:", error);
    return Response.json({ message: "Failed to load slots" }, { status: 500 });
  }
}

export const Route = createFileRoute("/api/hostel/allotment-slot")({
  server: {
    handlers: {
      GET: ({ request }) => GET(request),
    },
  },
});
