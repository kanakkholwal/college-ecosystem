import { createServerFn } from "@tanstack/react-start";

import { and, asc, eq, sql } from "drizzle-orm";
import { cache } from "react";
import { db } from "~/db/connect";
import { hostelStudents, hostels, outpasses } from "~/db/schema";
import {
  type ActionResult,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import {
  authorizeHostelManager,
  getHostelSession,
  isListedStaff,
} from "~/lib/hostel-access";
import { loadHostel } from "~/lib/hostel-db";

type DashboardStats = {
  pendingOutpasses: number;
  /** Students currently outside campus. */
  activeOutpasses: number;
  totalStudents: number;
  bannedStudents: number;
};

export type PendingOutpass = {
  _id: string;
  reason: string;
  roomNumber: string;
  expectedOutTime: string;
  expectedInTime: string;
  createdAt: string;
  student: { name: string; rollNumber: string } | null;
};

/** Campus-wide roles, or staff listed on the hostel by account id or email in any casing. */
const authorizeHostel = cache(async (hostelSlug: string) => {
  const access = await authorizeHostelManager(hostelSlug);
  if (access.ok) return { hostelId: access.hostel._id };
  if (access.status === 401) return { error: "Unauthorized" as const };
  if (access.status === 404) return { error: "Hostel not found" as const };

  // Listed staff keep access even when their account lacks a hostel staff role.
  const session = await getHostelSession();
  if (!session?.user) return { error: "Unauthorized" as const };
  const hostel = await loadHostel(eq(hostels.slug, hostelSlug));
  if (!hostel) return { error: "Hostel not found" as const };
  if (!isListedStaff(session.user, hostel)) {
    return { error: "Forbidden Access" as const };
  }
  return { hostelId: hostel._id };
});

const getWardenDashboardStatsServerFn = createServerFn({ method: "POST" })
  .validator((args: unknown) => args as [string])
  .handler(
    async ({ data: [hostelSlug] }): Promise<ActionResult<DashboardStats>> => {
      return runAction("Failed to load dashboard stats", async () => {
        const access = await authorizeHostel(hostelSlug);
        if ("error" in access) {
          throw new UserFacingError(access.error ?? "Unauthorized");
        }

        const hostelId = access.hostelId;
        const [[passes], [students]] = await Promise.all([
          db
            .select({
              pending: sql<number>`(count(*) filter (where ${outpasses.status} = 'pending'))::int`,
              active: sql<number>`(count(*) filter (where ${outpasses.status} = 'in_use'))::int`,
            })
            .from(outpasses)
            .where(eq(outpasses.hostelId, hostelId)),
          db
            .select({
              total: sql<number>`count(*)::int`,
              banned: sql<number>`(count(*) filter (where ${hostelStudents.banned}))::int`,
            })
            .from(hostelStudents)
            .where(eq(hostelStudents.hostelId, hostelId)),
        ]);

        return {
          pendingOutpasses: passes?.pending ?? 0,
          activeOutpasses: passes?.active ?? 0,
          totalStudents: students?.total ?? 0,
          bannedStudents: students?.banned ?? 0,
        };
      });
    }
  );

export const getWardenDashboardStats = async (hostelSlug: string) => {
  const result = await getWardenDashboardStatsServerFn({ data: [hostelSlug] });
  return result;
};

/** Oldest pending requests first, so the queue is worked in order. */
const getPendingOutpassesServerFn = createServerFn({ method: "POST" })
  .validator(
    (args: unknown) => args as [string, number | undefined, number | undefined]
  )
  .handler(
    async ({
      data: [hostelSlug, page = 1, limit = 20],
    }): Promise<ActionResult<PendingOutpass[]>> => {
      return runAction("Failed to fetch requests", async () => {
        const access = await authorizeHostel(hostelSlug);
        if ("error" in access) {
          throw new UserFacingError(access.error ?? "Unauthorized");
        }

        const safeLimit = Math.min(Math.max(1, limit), 50);
        const requests = await db
          .select({
            _id: outpasses.id,
            reason: outpasses.reason,
            roomNumber: outpasses.roomNumber,
            expectedOutTime: outpasses.expectedOutTime,
            expectedInTime: outpasses.expectedInTime,
            createdAt: outpasses.createdAt,
            student: {
              name: hostelStudents.name,
              rollNumber: hostelStudents.rollNumber,
            },
          })
          .from(outpasses)
          .leftJoin(hostelStudents, eq(hostelStudents.id, outpasses.studentId))
          .where(
            and(
              eq(outpasses.hostelId, access.hostelId),
              eq(outpasses.status, "pending")
            )
          )
          .orderBy(asc(outpasses.createdAt))
          .offset((Math.max(1, page) - 1) * safeLimit)
          .limit(safeLimit);

        return requests.map((r) => ({
          ...r,
          expectedOutTime: r.expectedOutTime.toISOString(),
          expectedInTime: r.expectedInTime.toISOString(),
          createdAt: r.createdAt.toISOString(),
        }));
      });
    }
  );

export const getPendingOutpasses = async (
  hostelSlug: string,
  page?: number,
  limit?: number
) => {
  const result = await getPendingOutpassesServerFn({
    data: [hostelSlug, page, limit],
  });
  return result;
};
