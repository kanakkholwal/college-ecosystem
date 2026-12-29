import type { InferSelectModel } from "drizzle-orm";
import {
  bigint,
  boolean,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { DEPARTMENTS } from "~/constants/core.departments";

export const departmentNameEnum = pgEnum("department_name_enum", [
  "Staff",
  ...DEPARTMENTS,
] as [string, ...string[]]);

export const userRolesEnum = pgEnum("user_roles_enum", [
  "admin",
  "student",
  "faculty",
  "hod",
  "cr",
  "staff",
  "assistant",
  "mmca",
  "warden",
  "librarian",
  "assistant_warden",
  "chief_warden",
  "guard",
] as [string, ...string[]]);

export const userGenderEnum = pgEnum("user_gender_enum", [
  "male",
  "female",
  "not_specified",
]);

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  username: text("username").notNull().unique(),
  displayUsername: text("displayUsername").notNull().default("not_specified"),
  // Spaces alias (displayUsername) changes are capped to one per 30 days.
  displayUsernameChangedAt: timestamp("displayUsernameChangedAt"),
  // Set when a student finishes or skips /welcome; null sends them there from the dashboard.
  onboardedAt: timestamp("onboardedAt"),
  // Opt-in: lists this person's alias posts (never anonymous ones) on their profile.
  showSpacesOnProfile: boolean("showSpacesOnProfile").notNull().default(false),
  emailVerified: boolean("emailVerified").notNull(),
  image: text("image"),
  createdAt: timestamp("createdAt").notNull(),
  updatedAt: timestamp("updatedAt").notNull(),
  role: text("role").notNull().default("user"),
  // Better Auth admin plugin: ban state written by create-user, ban-user and unban-user.
  banned: boolean("banned").default(false),
  banReason: text("banReason"),
  banExpires: timestamp("banExpires"),
  other_roles: userRolesEnum("other_roles").array().notNull().default([]),
  other_emails: text("other_emails").array().notNull().default([]),
  gender: userGenderEnum("gender")
    .notNull()
    .default("not_specified")
    .$default(() => "not_specified"),
  // Mongo Hostel ObjectId or null; validate writes with hostelIdSchema.
  hostelId: text("hostelId"),
  department: departmentNameEnum("department").notNull(),
});

export type UserType = InferSelectModel<typeof users>;

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expiresAt").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("createdAt").notNull(),
  updatedAt: timestamp("updatedAt").notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId")
    .notNull()
    .references(() => users.id),
  impersonatedBy: text("impersonatedBy"),
});

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    // Better Auth 1.7 scopes account identity by issuer: "local:credential" for
    // email/password, "https://accounts.google.com" for Google.
    issuer: text("issuer").notNull(),
    accountId: text("accountId").notNull(),
    providerId: text("providerId").notNull(),
    userId: text("userId")
      .notNull()
      .references(() => users.id),
    accessToken: text("accessToken"),
    refreshToken: text("refreshToken"),
    idToken: text("idToken"),
    accessTokenExpiresAt: timestamp("accessTokenExpiresAt"),
    refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("createdAt").notNull(),
    updatedAt: timestamp("updatedAt").notNull(),
  },
  (table) => [
    uniqueIndex("accounts_issuer_accountId_uidx").on(
      table.issuer,
      table.accountId
    ),
  ]
);

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt"),
  updatedAt: timestamp("updatedAt"),
});

/** Backs `rateLimit.storage: "database"` — memory storage is per-lambda and does nothing on serverless. */
export const rateLimits = pgTable("rateLimits", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("lastRequest", { mode: "number" }).notNull(),
});
