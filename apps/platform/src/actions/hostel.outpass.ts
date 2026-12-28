import { createServerFn } from "@tanstack/react-start";
import { invalidateRouter } from "~/lib/router-ref";

import { format } from "date-fns";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNull,
  or,
  type SQL,
} from "drizzle-orm";
import type z from "zod";
import { ROLES_ENUMS } from "~/constants";
import { REASONS, requestOutPassSchema } from "~/constants/hostel.outpass";
import { db } from "~/db/connect";
import { isEntityId } from "~/db/ids";
import { hostelStudents, hostels, outpasses } from "~/db/schema";
import {
  type ActionResult,
  fail,
  runAction,
  UserFacingError,
} from "~/lib/action-result";
import {
  authorizeGate,
  authorizeHostelManager,
  authorizeResident,
  getHostelSession,
  HOSTEL_STAFF_ROLES,
  hasRole,
  isCampusWide,
  isListedStaff,
} from "~/lib/hostel-access";
import { findOutpasses, loadHostel } from "~/lib/hostel-db";
import { isUniqueViolation } from "~/lib/pg-errors";
import { OPEN_OUTPASS_STATUSES, type OutPassType } from "~/types/hostel";

const OPEN_PASS_MESSAGE =
  "You already have a request waiting for review or a pass in use";
const SOMETHING_WENT_WRONG = "Something went wrong";

const iso = (date: Date) => date.toISOString();
const isoOrNull = (date: Date | null) => date?.toISOString() ?? null;

const endOfDay = (date: Date, addDays = 0) => {
  const d = new Date(date);
  d.setDate(d.getDate() + addDays);
  d.setHours(23, 59, 59, 999);
  return d;
};

const createOutPassServerFn = createServerFn({ method: "POST", strict: false })
  .validator((args: unknown) => args as [z.infer<typeof requestOutPassSchema>])
  .handler(async ({ data: [data] }): Promise<ActionResult<string>> => {
    const validationResponse = requestOutPassSchema.safeParse(data);
    if (!validationResponse.success) {
      return fail(
        validationResponse.error.issues[0]?.message ?? "Invalid request"
      );
    }
    const input = validationResponse.data;
    return runAction(SOMETHING_WENT_WRONG, async () => {
      const access = await authorizeResident();
      if (!access.ok) throw new UserFacingError(access.error);
      const { hosteler, hostel } = access;

      const now = new Date();
      if (
        hosteler.banned &&
        (!hosteler.bannedTill || hosteler.bannedTill > now)
      ) {
        throw new UserFacingError(
          `You can't request outpasses until ${hosteler.bannedTill ? format(new Date(hosteler.bannedTill), "dd/MM/yyyy HH:mm") : "the warden lifts the ban"}`
        );
      }
      if (!REASONS.includes(input.reason)) {
        throw new UserFacingError("Invalid Reason");
      }

      const [open] = await db
        .select({ id: outpasses.id })
        .from(outpasses)
        .where(
          and(
            eq(outpasses.studentId, hosteler._id),
            inArray(outpasses.status, [...OPEN_OUTPASS_STATUSES])
          )
        )
        .limit(1);
      if (open) throw new UserFacingError(OPEN_PASS_MESSAGE);

      if (
        input.roomNumber !== hosteler.roomNumber &&
        input.roomNumber !== "UNKNOWN"
      ) {
        await db
          .update(hostelStudents)
          .set({ roomNumber: input.roomNumber })
          .where(eq(hostelStudents.id, hosteler._id));
      }

      // Home and medical passes stay valid four days past the return date; the rest end that day.
      const returnDate = new Date(input.expectedInTime);
      const validTill =
        input.reason === "home" || input.reason === "medical"
          ? endOfDay(returnDate, 4)
          : endOfDay(returnDate);

      try {
        await db.insert(outpasses).values({
          studentId: hosteler._id,
          hostelId: hostel._id,
          roomNumber: input.roomNumber,
          address: input.address,
          reason: input.reason,
          expectedInTime: new Date(input.expectedInTime),
          expectedOutTime: new Date(input.expectedOutTime),
          status: "pending",
          validTill,
        });
      } catch (err) {
        // A concurrent request won the race past the check above.
        if (isUniqueViolation(err, "one_open_outpass_per_student")) {
          throw new UserFacingError(OPEN_PASS_MESSAGE);
        }
        throw err;
      }

      return "Outpass Requested Successfully";
    });
  });

export const createOutPass = async (
  data: z.infer<typeof requestOutPassSchema>
) => {
  const result = await createOutPassServerFn({ data: [data] });
  return result;
};

const getOutPassForHostelerServerFn = createServerFn({
  method: "POST",
  strict: false,
}).handler(async (): Promise<ActionResult<OutPassType[]>> => {
  return runAction(SOMETHING_WENT_WRONG, async () => {
    const access = await authorizeResident();
    if (!access.ok) throw new UserFacingError(access.error);
    return findOutpasses(eq(outpasses.studentId, access.hosteler._id), {
      limit: 10,
    });
  });
});

export const getOutPassForHosteler = async () => {
  const result = await getOutPassForHostelerServerFn();
  return result;
};

/** Gate staff and campus-wide roles only. */
const getOutPassHistoryByRollNoServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: unknown) => args as [string])
  .handler(async ({ data: [rollNo] }): Promise<ActionResult<OutPassType[]>> => {
    return runAction(SOMETHING_WENT_WRONG, async () => {
      const session = await getHostelSession();
      if (
        !session?.user ||
        !(
          hasRole(session.user, [ROLES_ENUMS.GUARD]) ||
          isCampusWide(session.user)
        )
      ) {
        throw new UserFacingError("Unauthorized");
      }
      const roll = rollNo.trim();
      const [student] = await db
        .select({ id: hostelStudents.id })
        .from(hostelStudents)
        .where(
          inArray(hostelStudents.rollNumber, [
            roll,
            roll.toLowerCase(),
            roll.toUpperCase(),
          ])
        )
        .limit(1);
      if (!student) return [];
      return findOutpasses(eq(outpasses.studentId, student.id), { limit: 10 });
    });
  });

export const getOutPassHistoryByRollNo = async (rollNo: string) => {
  const result = await getOutPassHistoryByRollNoServerFn({ data: [rollNo] });
  return result;
};

/** Visible to the student it belongs to, that hostel's staff, gate staff and campus-wide roles. */
const getOutPassByIdServerFn = createServerFn({ method: "POST", strict: false })
  .validator((args: unknown) => args as [string])
  .handler(
    async ({ data: [id] }): Promise<ActionResult<OutPassType | null>> => {
      return runAction(SOMETHING_WENT_WRONG, async () => {
        const session = await getHostelSession();
        if (!session?.user) throw new UserFacingError("Unauthorized");
        if (!isEntityId(id)) return null;
        const [outPass] = await findOutpasses(eq(outpasses.id, id), {
          limit: 1,
        });
        if (!outPass) return null;

        const user = session.user;
        const email = user.email.trim().toLowerCase();
        const isStaffOf = async () => {
          if (!hasRole(user, HOSTEL_STAFF_ROLES)) return false;
          const hostel = await loadHostel(eq(hostels.id, outPass.hostel._id));
          return !!hostel && isListedStaff(user, hostel);
        };
        const allowed =
          outPass.student.email.toLowerCase() === email ||
          isCampusWide(user) ||
          hasRole(user, [ROLES_ENUMS.GUARD]) ||
          (await isStaffOf());
        return allowed ? outPass : null;
      });
    }
  );

export const getOutPassById = async (id: string) => {
  const result = await getOutPassByIdServerFn({ data: [id] });
  return result;
};

const describeGateState = (status?: string) => {
  switch (status) {
    case "pending":
      return "This outpass is still waiting for the warden's approval.";
    case "rejected":
      return "This outpass was rejected by the warden.";
    case "processed":
      return "This outpass has already been used.";
    default:
      return "This outpass can't be used right now.";
  }
};

/** Atomic approved -> in_use -> processed, so a double scan never logs twice or steps back. */
const allowEntryExitServerFn = createServerFn({ method: "POST", strict: false })
  .validator((args: unknown) => args as [string, "entry" | "exit"])
  .handler(
    async ({ data: [id, action_type] }): Promise<ActionResult<string>> => {
      return runAction("Couldn't update the outpass. Try again.", async () => {
        const access = await authorizeGate();
        if (!access.ok) throw new UserFacingError(access.error);
        if (!isEntityId(id)) throw new UserFacingError("Outpass not found");
        if (action_type !== "entry" && action_type !== "exit") {
          throw new UserFacingError("Invalid action type provided.");
        }
        const now = new Date();
        const loggedBy = access.session.user.id;
        const currentStatus = async () => {
          const [row] = await db
            .select({ status: outpasses.status })
            .from(outpasses)
            .where(eq(outpasses.id, id))
            .limit(1);
          return row;
        };

        if (action_type === "exit") {
          const [updated] = await db
            .update(outpasses)
            .set({
              status: "in_use",
              actualOutTime: now,
              exitLoggedBy: loggedBy,
            })
            .where(
              and(
                eq(outpasses.id, id),
                eq(outpasses.status, "approved"),
                isNull(outpasses.actualOutTime),
                gt(outpasses.expectedInTime, now)
              )
            )
            .returning({ id: outpasses.id });
          if (updated) return "Exit logged.";

          const current = await currentStatus();
          if (!current) throw new UserFacingError("Outpass not found");
          if (current.status === "in_use") return "Exit was already logged.";
          if (current.status === "approved") {
            throw new UserFacingError("This outpass has expired.");
          }
          throw new UserFacingError(describeGateState(current.status));
        }

        const [updated] = await db
          .update(outpasses)
          .set({
            status: "processed",
            actualInTime: now,
            entryLoggedBy: loggedBy,
          })
          .where(
            and(
              eq(outpasses.id, id),
              eq(outpasses.status, "in_use"),
              isNull(outpasses.actualInTime)
            )
          )
          .returning({ id: outpasses.id });
        if (updated) return "Return logged.";

        const current = await currentStatus();
        if (!current) throw new UserFacingError("Outpass not found");
        if (current.status === "processed") return "Return was already logged.";
        if (current.status === "approved") {
          throw new UserFacingError("Log the exit before the return.");
        }
        throw new UserFacingError(describeGateState(current.status));
      });
    }
  );

export const allowEntryExit = async (
  id: string,
  action_type: "entry" | "exit"
) => {
  const result = await allowEntryExitServerFn({ data: [id, action_type] });
  return result;
};

/** Hostel staff decide once while pending; a repeat is a no-op, the opposite is refused. */
const approveRejectOutPassServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator(
    (args: unknown) =>
      args as [string, "approve" | "reject", string | undefined]
  )
  .handler(
    async ({ data: [id, action, reason] }): Promise<ActionResult<string>> => {
      if (!isEntityId(id)) return fail("Outpass not found");
      if (action !== "approve" && action !== "reject") {
        return fail("Invalid action type");
      }
      const rejectionReason = reason?.trim().slice(0, 500) ?? "";
      if (action === "reject" && rejectionReason.length < 3) {
        return fail("Add a reason so the student knows what to fix");
      }
      return runAction("Couldn't update the request. Try again.", async () => {
        const [target] = await db
          .select({ hostelId: outpasses.hostelId })
          .from(outpasses)
          .where(eq(outpasses.id, id))
          .limit(1);
        if (!target) throw new UserFacingError("Outpass not found");

        const access = await authorizeHostelManager(target.hostelId, "id");
        if (!access.ok) throw new UserFacingError(access.error);

        const nextStatus = action === "approve" ? "approved" : "rejected";
        const [updated] = await db
          .update(outpasses)
          .set({
            status: nextStatus,
            reviewedBy: access.session.user.id,
            reviewedAt: new Date(),
            rejectionReason: action === "reject" ? rejectionReason : null,
          })
          .where(
            and(
              eq(outpasses.id, id),
              eq(outpasses.hostelId, access.hostel._id),
              eq(outpasses.status, "pending")
            )
          )
          .returning({ id: outpasses.id });

        if (updated) {
          return action === "approve" ? "Outpass approved" : "Outpass rejected";
        }

        const [current] = await db
          .select({ status: outpasses.status })
          .from(outpasses)
          .where(eq(outpasses.id, id))
          .limit(1);
        if (current?.status === nextStatus) {
          return action === "approve"
            ? "Outpass was already approved"
            : "Outpass was already rejected";
        }
        throw new UserFacingError(
          `Someone already ${current?.status === "rejected" ? "rejected" : "approved"} this request`
        );
      });
    }
  );

export const approveRejectOutPass = async (
  id: string,
  action: "approve" | "reject",
  reason?: string | undefined
) => {
  const result = await approveRejectOutPassServerFn({
    data: [id, action, reason],
  });
  await invalidateRouter();
  return result;
};

export type OutpassQueueItem = {
  _id: string;
  reason: OutPassType["reason"];
  address: string;
  roomNumber: string;
  expectedOutTime: string;
  expectedInTime: string;
  createdAt: string;
  student: { _id: string; name: string; rollNumber: string } | null;
};

export type OutpassStatusCounts = Record<OutPassType["status"], number>;

/** Pending requests oldest first, plus a count for every status. */
const getOutpassQueueServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: unknown) => args as [string, number | undefined])
  .handler(
    async ({
      data: [slug, limit = 50],
    }): Promise<
      ActionResult<{ pending: OutpassQueueItem[]; counts: OutpassStatusCounts }>
    > => {
      return runAction("Failed to load requests", async () => {
        const access = await authorizeHostelManager(slug);
        if (!access.ok) throw new UserFacingError(access.error);
        const hostelId = access.hostel._id;
        const [pending, grouped] = await Promise.all([
          db
            .select({
              _id: outpasses.id,
              reason: outpasses.reason,
              address: outpasses.address,
              roomNumber: outpasses.roomNumber,
              expectedOutTime: outpasses.expectedOutTime,
              expectedInTime: outpasses.expectedInTime,
              createdAt: outpasses.createdAt,
              student: {
                _id: hostelStudents.id,
                name: hostelStudents.name,
                rollNumber: hostelStudents.rollNumber,
              },
            })
            .from(outpasses)
            .leftJoin(
              hostelStudents,
              eq(hostelStudents.id, outpasses.studentId)
            )
            .where(
              and(
                eq(outpasses.hostelId, hostelId),
                eq(outpasses.status, "pending")
              )
            )
            .orderBy(asc(outpasses.createdAt))
            .limit(Math.min(Math.max(1, limit), 100)),
          db
            .select({ status: outpasses.status, count: count() })
            .from(outpasses)
            .where(eq(outpasses.hostelId, hostelId))
            .groupBy(outpasses.status),
        ]);
        const counts: OutpassStatusCounts = {
          pending: 0,
          approved: 0,
          rejected: 0,
          in_use: 0,
          processed: 0,
        };
        for (const g of grouped) {
          if (g.status in counts) counts[g.status] = g.count;
        }
        return {
          pending: pending.map((p) => ({
            ...p,
            expectedOutTime: iso(p.expectedOutTime),
            expectedInTime: iso(p.expectedInTime),
            createdAt: iso(p.createdAt),
          })),
          counts,
        };
      });
    }
  );

export const getOutpassQueue = async (slug: string, limit = 50) => {
  const result = await getOutpassQueueServerFn({ data: [slug, limit] });
  return result;
};

export type OutpassLogRow = {
  _id: string;
  status: OutPassType["status"];
  reason: OutPassType["reason"];
  roomNumber: string;
  expectedOutTime: string;
  expectedInTime: string;
  actualOutTime: string | null;
  actualInTime: string | null;
  createdAt: string;
  updatedAt: string;
  student: { _id: string; name: string; rollNumber: string } | null;
};

const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

type getOutPassHistoryForHostelQuery = {
  slug: string;
  query?: string;
  status?: string;
  page?: number;
  limit?: number;
  sortBy?: "asc" | "desc";
};

const getOutPassHistoryForHostelServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: unknown) => args as getOutPassHistoryForHostelQuery)
  .handler(
    async ({
      data,
    }): Promise<ActionResult<{ rows: OutpassLogRow[]; total: number }>> => {
      const {
        slug,
        query,
        status,
        page = 1,
        limit = 50,
        sortBy = "desc",
      } = data;
      return runAction("Failed to load outpass logs", async () => {
        const access = await authorizeHostelManager(slug);
        if (!access.ok) throw new UserFacingError(access.error);
        const hostelId = access.hostel._id;
        const filters: SQL[] = [eq(outpasses.hostelId, hostelId)];
        if (status && status !== "all") {
          filters.push(eq(outpasses.status, status as OutPassType["status"]));
        }

        const term = query?.trim();
        if (term) {
          const pattern = `%${escapeLike(term)}%`;
          filters.push(
            inArray(
              outpasses.studentId,
              db
                .select({ id: hostelStudents.id })
                .from(hostelStudents)
                .where(
                  and(
                    eq(hostelStudents.hostelId, hostelId),
                    or(
                      ilike(hostelStudents.name, pattern),
                      ilike(hostelStudents.rollNumber, pattern)
                    )
                  )
                )
                .limit(500)
            )
          );
        }
        const where = and(...filters);

        const safeLimit = Math.min(Math.max(1, limit), 100);
        const safePage = Math.max(1, page);
        const [rows, total] = await Promise.all([
          db
            .select({
              _id: outpasses.id,
              status: outpasses.status,
              reason: outpasses.reason,
              roomNumber: outpasses.roomNumber,
              expectedOutTime: outpasses.expectedOutTime,
              expectedInTime: outpasses.expectedInTime,
              actualOutTime: outpasses.actualOutTime,
              actualInTime: outpasses.actualInTime,
              createdAt: outpasses.createdAt,
              updatedAt: outpasses.updatedAt,
              student: {
                _id: hostelStudents.id,
                name: hostelStudents.name,
                rollNumber: hostelStudents.rollNumber,
              },
            })
            .from(outpasses)
            .leftJoin(
              hostelStudents,
              eq(hostelStudents.id, outpasses.studentId)
            )
            .where(where)
            .orderBy(
              sortBy === "asc"
                ? asc(outpasses.createdAt)
                : desc(outpasses.createdAt)
            )
            .offset((safePage - 1) * safeLimit)
            .limit(safeLimit),
          db.$count(outpasses, where),
        ]);
        return {
          rows: rows.map((row) => ({
            ...row,
            expectedOutTime: iso(row.expectedOutTime),
            expectedInTime: iso(row.expectedInTime),
            actualOutTime: isoOrNull(row.actualOutTime),
            actualInTime: isoOrNull(row.actualInTime),
            createdAt: iso(row.createdAt),
            updatedAt: iso(row.updatedAt),
          })),
          total,
        };
      });
    }
  );

export const getOutPassHistoryForHostel = async (
  args: getOutPassHistoryForHostelQuery
) => {
  const result = await getOutPassHistoryForHostelServerFn({ data: args });
  return result;
};

type HostelerProfile = {
  _id: string;
  name: string;
  rollNumber: string;
  email: string;
  roomNumber: string;
};

/** One resident's outpasses, for staff of the hostel that resident belongs to. */
const getOutPassByIdForHostelerServerFn = createServerFn({
  method: "POST",
  strict: false,
})
  .validator((args: unknown) => args as [string, string | undefined])
  .handler(
    async ({
      data: [studentId, slug],
    }): Promise<
      ActionResult<{ outpasses: OutPassType[]; student: HostelerProfile }>
    > => {
      if (!isEntityId(studentId)) return fail("Student not found");
      return runAction(SOMETHING_WENT_WRONG, async () => {
        const [student] = await db
          .select({
            _id: hostelStudents.id,
            name: hostelStudents.name,
            rollNumber: hostelStudents.rollNumber,
            email: hostelStudents.email,
            roomNumber: hostelStudents.roomNumber,
            hostelId: hostelStudents.hostelId,
          })
          .from(hostelStudents)
          .where(eq(hostelStudents.id, studentId))
          .limit(1);
        if (!student?.hostelId) throw new UserFacingError("Student not found");
        const access = await authorizeHostelManager(student.hostelId, "id");
        if (!access.ok) throw new UserFacingError(access.error);
        if (slug && access.hostel.slug !== slug) {
          throw new UserFacingError("Student not found");
        }

        const list = await findOutpasses(eq(outpasses.studentId, student._id), {
          limit: 200,
        });

        const { hostelId, ...profile } = student;
        return { outpasses: list, student: profile };
      });
    }
  );

export const getOutPassByIdForHosteler = async (
  studentId: string,
  slug?: string | undefined
) => {
  const result = await getOutPassByIdForHostelerServerFn({
    data: [studentId, slug],
  });
  return result;
};
