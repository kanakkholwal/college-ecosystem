import { type InferSelectModel, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { newId } from "../ids";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () =>
  ts("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const HOSTEL_GENDERS = ["male", "female", "guest_hostel"] as const;
export const HOSTEL_STAFF_ROLES = [
  "warden",
  "mmca",
  "assistant_warden",
] as const;
export const STUDENT_GENDERS = ["male", "female", "not_specified"] as const;
export const OUTPASS_REASONS = [
  "outing",
  "medical",
  "home",
  "market",
  "other",
] as const;
export const OUTPASS_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "in_use",
  "processed",
] as const;

export const hostels = pgTable(
  "hostels",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    gender: text("gender", { enum: HOSTEL_GENDERS }).notNull(),
    wardenName: text("warden_name").notNull(),
    wardenEmail: text("warden_email").notNull(),
    wardenUserId: text("warden_user_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      "hostels_gender",
      sql`${t.gender} in ('male', 'female', 'guest_hostel')`
    ),
    index("hostels_warden_email_idx").on(t.wardenEmail),
  ]
);

/** Was `Hostel.administrators[]`; staff access matches on user id or email. */
export const hostelStaff = pgTable(
  "hostel_staff",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    hostelId: text("hostel_id")
      .notNull()
      .references(() => hostels.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    role: text("role", { enum: HOSTEL_STAFF_ROLES }).notNull(),
    userId: text("user_id"),
    position: integer("position").notNull().default(0),
  },
  (t) => [
    check(
      "hostel_staff_role",
      sql`${t.role} in ('warden', 'mmca', 'assistant_warden')`
    ),
    uniqueIndex("hostel_staff_hostel_email_idx").on(t.hostelId, t.email),
    index("hostel_staff_email_idx").on(t.email),
    index("hostel_staff_user_idx").on(t.userId),
  ]
);

export const hostelStudents = pgTable(
  "hostel_students",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    rollNumber: text("roll_number").notNull().unique(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    gender: text("gender", { enum: STUDENT_GENDERS }).notNull(),
    position: text("position").notNull().default("none"),
    cgpi: real("cgpi").notNull().default(0),
    userId: text("user_id"),
    // Replaces the Mongo pre-deleteOne hook that nulled students when a hostel went away.
    hostelId: text("hostel_id").references(() => hostels.id, {
      onDelete: "set null",
    }),
    hostelSlug: text("hostel_slug"),
    roomNumber: text("room_number").notNull().default("UNKNOWN"),
    phoneNumber: text("phone_number"),
    banned: boolean("banned").notNull().default(false),
    bannedTill: ts("banned_till"),
    bannedReason: text("banned_reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      "hostel_students_gender",
      sql`${t.gender} in ('male', 'female', 'not_specified')`
    ),
    index("hostel_students_hostel_idx").on(t.hostelId),
    index("hostel_students_user_idx").on(t.userId),
  ]
);

export const outpasses = pgTable(
  "outpasses",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    studentId: text("student_id")
      .notNull()
      .references(() => hostelStudents.id, { onDelete: "cascade" }),
    hostelId: text("hostel_id")
      .notNull()
      .references(() => hostels.id, { onDelete: "cascade" }),
    roomNumber: text("room_number").notNull(),
    address: text("address").notNull(),
    reason: text("reason", { enum: OUTPASS_REASONS }).notNull(),
    expectedOutTime: ts("expected_out_time").notNull(),
    expectedInTime: ts("expected_in_time").notNull(),
    actualOutTime: ts("actual_out_time"),
    actualInTime: ts("actual_in_time"),
    validTill: ts("valid_till"),
    status: text("status", { enum: OUTPASS_STATUSES })
      .notNull()
      .default("pending"),
    rejectionReason: varchar("rejection_reason", { length: 500 }),
    reviewedBy: text("reviewed_by"),
    reviewedAt: ts("reviewed_at"),
    exitLoggedBy: text("exit_logged_by"),
    entryLoggedBy: text("entry_logged_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      "outpasses_reason",
      sql`${t.reason} in ('outing', 'medical', 'home', 'market', 'other')`
    ),
    check(
      "outpasses_status",
      sql`${t.status} in ('pending', 'approved', 'rejected', 'in_use', 'processed')`
    ),
    index("outpasses_hostel_status_idx").on(t.hostelId, t.status, t.createdAt),
    index("outpasses_student_created_idx").on(t.studentId, t.createdAt.desc()),
    uniqueIndex("one_open_outpass_per_student")
      .on(t.studentId)
      .where(sql`${t.status} in ('pending', 'in_use')`),
  ]
);

export const hostelRooms = pgTable(
  "hostel_rooms",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    hostelId: text("hostel_id")
      .notNull()
      .references(() => hostels.id, { onDelete: "cascade" }),
    roomNumber: text("room_number").notNull(),
    capacity: integer("capacity").notNull(),
    occupiedSeats: integer("occupied_seats").notNull().default(0),
    hostStudentId: text("host_student_id").references(() => hostelStudents.id, {
      onDelete: "set null",
    }),
    isLocked: boolean("is_locked").notNull().default(false),
  },
  (t) => [
    check("hostel_rooms_capacity", sql`${t.capacity} between 1 and 7`),
    check("hostel_rooms_occupancy", sql`${t.occupiedSeats} >= 0`),
    // Mongo had no such index; the app checked it in code.
    uniqueIndex("hostel_rooms_hostel_number_idx").on(t.hostelId, t.roomNumber),
  ]
);

export const roomMembers = pgTable(
  "room_members",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    studentId: text("student_id")
      .notNull()
      .unique()
      .references(() => hostelStudents.id, { onDelete: "cascade" }),
    roomId: text("room_id")
      .notNull()
      .references(() => hostelRooms.id, { onDelete: "cascade" }),
    hostelId: text("hostel_id")
      .notNull()
      .references(() => hostels.id, { onDelete: "cascade" }),
  },
  (t) => [index("room_members_room_idx").on(t.roomId)]
);

export const allotmentSlots = pgTable(
  "allotment_slots",
  {
    id: text("id").primaryKey().$defaultFn(newId),
    hostelId: text("hostel_id")
      .notNull()
      .references(() => hostels.id, { onDelete: "cascade" }),
    startingTime: ts("starting_time").notNull(),
    endingTime: ts("ending_time").notNull(),
    // A few hundred student emails; membership is `email = any(alloted_for)`.
    allotedFor: text("alloted_for")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
  },
  (t) => [index("allotment_slots_hostel_idx").on(t.hostelId)]
);

export type HostelRow = InferSelectModel<typeof hostels>;
export type HostelStaffRow = InferSelectModel<typeof hostelStaff>;
export type HostelStudentRow = InferSelectModel<typeof hostelStudents>;
export type OutpassRow = InferSelectModel<typeof outpasses>;
export type HostelRoomRow = InferSelectModel<typeof hostelRooms>;
export type RoomMemberRow = InferSelectModel<typeof roomMembers>;
export type AllotmentSlotRow = InferSelectModel<typeof allotmentSlots>;
