import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";
import { db } from "~/db/connect";
import { hostelStudents } from "~/db/schema";
import { authorizeResident } from "~/lib/hostel-access";

export type ResidentContext =
  | { ok: false; error: string }
  | {
      ok: true;
      name: string;
      rollNumber: string;
      roomNumber: string;
      hostelName: string;
      phoneNumber: string | null;
      ban: { till: string | null; reason: string | null } | null;
    };

/** The signed-in student's hostel record; the ban counts only while it is still running. */
const getResidentContextServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<ResidentContext> => {
    const access = await authorizeResident();
    if (!access.ok) return { ok: false, error: access.error };
    const { hosteler, hostel } = access;

    const [extra] = await db
      .select({
        phoneNumber: hostelStudents.phoneNumber,
        bannedReason: hostelStudents.bannedReason,
      })
      .from(hostelStudents)
      .where(eq(hostelStudents.id, hosteler._id))
      .limit(1);

    const banned =
      hosteler.banned &&
      (!hosteler.bannedTill || new Date(hosteler.bannedTill) > new Date());

    return {
      ok: true,
      name: hosteler.name,
      rollNumber: hosteler.rollNumber,
      roomNumber: hosteler.roomNumber,
      hostelName: hostel.name,
      phoneNumber: extra?.phoneNumber || null,
      ban: banned
        ? {
            till: hosteler.bannedTill
              ? new Date(hosteler.bannedTill).toISOString()
              : null,
            reason: extra?.bannedReason || null,
          }
        : null,
    };
  }
);

export const getResidentContext = async () => {
  const result = await getResidentContextServerFn();
  return result;
};
