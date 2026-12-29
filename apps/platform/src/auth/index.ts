// biome-ignore assist/source/organizeImports: too much sort
// Server only: if a client chunk reaches this file, dev mocks it instead of running better-auth
// in the browser, where its zod 4 schemas resolve to the app's zod 3 (".loose is not a function").
import "@tanstack/react-start/server-only";
import { defineRequestState, hasRequestState } from "@better-auth/core/context";
import { type BetterAuthOptions, betterAuth, type User } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { admin, haveIBeenPwned, username } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { eq, sql } from "drizzle-orm";
import { APP_AUTH_ERROR_CODES } from "~/auth/errors";
import { emailSchema, ROLES_ENUMS } from "~/constants";
import {
  getDepartmentByRollNo,
  isValidRollNumber,
} from "~/constants/core.departments";
import { toHostelId } from "~/constants/hostel_n_outpass";
import { db } from "~/db/connect";
import {
  accounts,
  faculties,
  rateLimits,
  results,
  sessions,
  users,
  verifications,
} from "~/db/schema";
import {
  type EmailTemplateId,
  type EmailTemplateProps,
  sendEmail,
} from "~/lib/email";
import { resolveEmailProvider } from "~/lib/email/providers";
import { getHostelStudent } from "~/lib/hostel-student";
import { AUTH_COOKIE_PREFIX, appConfig, orgConfig } from "~/project.config";
import { getBaseURL } from "~/utils/env";

const VERIFY_EMAIL_PATH_PREFIX = "/auth/verify-mail";
const RESET_PASSWORD_PATH_PREFIX = "/auth/reset-password";
const VERIFY_EMAIL_EXPIRES_IN_S = 60 * 60;
const RESET_PASSWORD_EXPIRES_IN_S = 60 * 60;

const baseUrl = new URL(getBaseURL());

const isProd = process.env.NODE_ENV === "production";
const BETTER_AUTH_SECRET = process.env.BETTER_AUTH_SECRET;

if (isProd && !BETTER_AUTH_SECRET) {
  // Better Auth silently falls back to a dev secret, which invalidates every
  // session on the next deploy. Fail the boot instead.
  throw new Error("BETTER_AUTH_SECRET is required in production");
}

const PROFILE_LOCKED_FIELDS = [
  "other_roles",
  "username",
  "department",
  "gender",
  "hostelId",
  "role",
] as const;

export const ORG_EMAIL_REQUIRED = `Use your ${orgConfig.mailSuffix} account to sign in`;

/** Case-insensitive: Google may return the address with different casing than we store. */
export function isOrgEmail(email: string): boolean {
  return emailSchema.safeParse(email.trim().toLowerCase()).success;
}

// Better Auth swallows errors from email senders (runInBackgroundOrAwait), so failures are
// recorded per request and turned into an error response by the after hook below.
const emailSendFailed = defineRequestState(() => false);

function describeError(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const { code, cause } = err as Error & { code?: unknown };
  const causeText = cause instanceof Error ? ` (cause: ${cause.message})` : "";
  return `${err.name}: ${err.message || "no message"}${code ? ` [${String(code)}]` : ""}${causeText}`;
}

function emailProviderName(): string {
  try {
    return resolveEmailProvider();
  } catch (err) {
    return `unresolved (${err instanceof Error ? err.message : String(err)})`;
  }
}

async function sendAuthEmail<T extends EmailTemplateId>(
  template: T,
  to: string,
  props: EmailTemplateProps<T>
) {
  try {
    await sendEmail({ template, to, props });
  } catch (err) {
    // Workers logs keep only the stack of a logged Error, so the cause is spelled out in the message.
    console.error(
      `[auth] ${template} email to ${to} failed via ${emailProviderName()}: ${describeError(err)}`,
      err
    );
    if (await hasRequestState()) await emailSendFailed.set(true);
  }
}

/** Copies Better Auth's callbackURL into our link as `next`, same-site paths only. */
function carryNext(betterAuthUrl: string, link: URL) {
  try {
    const callback = new URL(betterAuthUrl).searchParams.get("callbackURL");
    if (callback?.startsWith("/") && !callback.startsWith("//")) {
      link.searchParams.set("next", callback);
    }
  } catch {}
}

function assertOrgEmail(email: string): void {
  if (!isOrgEmail(email)) {
    throw new APIError("NOT_ACCEPTABLE", {
      code: APP_AUTH_ERROR_CODES.ORG_EMAIL_REQUIRED,
      message: ORG_EMAIL_REQUIRED,
    });
  }
}

export const trustedOrigins = new Set<string>([
  // Apex + every subdomain of nith.eu.org, so the platform can run on any
  // *.nith.eu.org host (app, platform, auth, os, dev, …) without edits here.
  // Scheme-qualified on purpose: bare hostnames are not a documented form, and
  // the https:// prefix stops the pattern from matching plaintext origins.
  "https://nith.eu.org",
  "https://*.nith.eu.org",
  appConfig.url,
  `https://${appConfig.appDomain}`,
  ...(isProd ? [] : ["http://localhost:3000", "http://localhost:3001"]),
]);

export const betterAuthOptions = {
  appName: appConfig.name,
  baseURL: baseUrl.toString(),
  secret: BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      users,
      sessions,
      accounts,
      verifications,
      rateLimits,
    },
    //if all of them are just using plural form, you can just pass the option below
    usePlural: true,
  }),
  databaseHooks: {
    session: {
      create: {
        // create.before on users only guards new accounts; this closes the door
        // on anything already in the table with a non-org email. Reads the user
        // rather than ctx.context.session, which is still null while signing in.
        before: async (session, ctx) => {
          const user = await ctx?.context.internalAdapter.findUserById(
            session.userId
          );
          if (user && !isOrgEmail(user.email)) {
            throw new APIError("FORBIDDEN", {
              code: APP_AUTH_ERROR_CODES.ORG_EMAIL_REQUIRED,
              message: ORG_EMAIL_REQUIRED,
            });
          }
          if (user) await upgradeStaffToFaculty(user);
        },
      },
    },
    user: {
      create: {
        before: async (user, ctx) => {
          assertOrgEmail(user.email);
          // Checked here, not in mapProfileToUser: a throw there skips the OAuth error redirect.
          if (ctx?.path?.startsWith("/callback") && !user.emailVerified) {
            throw new APIError("NOT_ACCEPTABLE", {
              code: APP_AUTH_ERROR_CODES.GOOGLE_EMAIL_NOT_VERIFIED,
              message: "Your Google account email is not verified",
            });
          }
          const info = await getUserInfo(user);
          console.log("[CREATING_USER]:", info.username, info.other_roles);
          return {
            data: {
              ...user,
              ...info,
              // Only Google proves the mailbox; email sign-ups stay unverified until the link is clicked,
              // otherwise anyone could claim a classmate's address and later inherit their Google login.
              emailVerified: ctx?.path?.startsWith("/callback")
                ? true
                : user.emailVerified,
            },
          };
        },
      },
      update: {
        // These fields are `input: true` so sign-up accepts them, which also exposes them on
        // /update-user. Only the admin tools (direct DB writes) may change them.
        before: async (user, ctx) => {
          if (ctx?.path !== "/update-user") return;
          const locked = PROFILE_LOCKED_FIELDS.filter((field) => field in user);
          if (locked.length > 0) {
            throw new APIError("FORBIDDEN", {
              message: `${locked.join(", ")} can only be changed by an admin`,
            });
          }
        },
      },
      // delete:{
      //   before: async (user) => {
      //     console.log("[DELETING_USER]:", user.email);
      //     return {
      //       data: {
      //         ...user,
      //       },
      //     };
      //   },
      // }
    },
  },
  hooks: {
    after: createAuthMiddleware(async () => {
      if (!(await hasRequestState()) || !(await emailSendFailed.get())) return;
      throw new APIError("INTERNAL_SERVER_ERROR", {
        code: APP_AUTH_ERROR_CODES.EMAIL_SEND_FAILED,
        message: "Error sending email",
      });
    }),
  },
  // throw:false lets OAuth callback failures land on errorURL instead of
  // surfacing as a raw 500 — the create-user hook below throws for students
  // with no result record, and that has to be a readable page.
  onAPIError: {
    throw: false,
    errorURL: "/auth/error",
    onError: (error) => {
      console.error("[AUTH_ERROR]:", error);
    },
  },
  // Memory storage is per-instance, so it does nothing on serverless; the
  // database store is shared across every lambda.
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    storage: "database",
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    // With verification on, Better Auth answers an existing email with a fake success and sends nothing;
    // most accounts were imported without a password, so mail them a link to set one.
    onExistingUserSignUp: async ({ user }) => {
      await auth.api
        .requestPasswordReset({
          body: { email: user.email, redirectTo: RESET_PASSWORD_PATH_PREFIX },
        })
        .catch((err) =>
          console.error("[auth] existing-user reset mail failed", err)
        );
    },
    resetPasswordTokenExpiresIn: RESET_PASSWORD_EXPIRES_IN_S,
    sendResetPassword: async ({ user, token, url }) => {
      const resetUrl = new URL(RESET_PASSWORD_PATH_PREFIX, getBaseURL());
      resetUrl.searchParams.set("token", token);
      carryNext(url, resetUrl);
      await sendAuthEmail("reset-password", user.email, {
        name: user.name,
        email: user.email,
        resetUrl: resetUrl.toString(),
        expiresInMinutes: RESET_PASSWORD_EXPIRES_IN_S / 60,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    // requireEmailVerification blocks sign-in until verified, so a user who lost
    // the first mail needs sign-in to reissue one, and the link itself to log
    // them in — otherwise verifying just dumps them back on the login form.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: VERIFY_EMAIL_EXPIRES_IN_S,
    sendVerificationEmail: async ({ user, token, url }) => {
      const verifyUrl = new URL(VERIFY_EMAIL_PATH_PREFIX, getBaseURL());
      verifyUrl.searchParams.set("token", token);
      carryNext(url, verifyUrl);
      await sendAuthEmail("verify-email", user.email, {
        name: user.name,
        email: user.email,
        verifyUrl: verifyUrl.toString(),
        expiresInMinutes: VERIFY_EMAIL_EXPIRES_IN_S / 60,
      });
    },
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_ID,
      clientSecret: process.env.GOOGLE_SECRET,
      // Rejects Google accounts outside the college domain; the user create hook still checks the email.
      hd: orgConfig.domain,
      mapProfileToUser: (profile) => ({ image: profile.picture }),
    },
  },
  advanced: {
    crossSubDomainCookies: {
      enabled: process.env.NODE_ENV === "production",
      domain: appConfig.appDomain,
    },
    cookiePrefix: AUTH_COOKIE_PREFIX,
    // Cloudflare sets CF-Connecting-IP on every request, so rate limits key on the real client.
    ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"] },
  },
  trustedOrigins: Array.from(trustedOrigins),
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        input: false,
        defaultValue: "user",
      },
      // Derived from the email in user.create.before, so clients never send them.
      other_roles: {
        type: "string[]",
        required: true,
        input: false,
        defaultValue: [],
      },
      other_emails: {
        type: "string[]",
        required: false,
        input: false,
      },
      hostelId: {
        type: "string",
        required: false,
        input: false,
        defaultValue: null,
      },
      gender: {
        type: "string",
        input: true,
        defaultValue: "not_specified",
      },
      username: {
        type: "string",
        required: true,
        unique: true,
        input: true,
      },
      department: {
        type: "string",
        required: true,
        input: false,
        defaultValue: "Staff",
      },
    },
  },
  session: {
    expiresIn: 604800, // 7 days
    // Lets the edge proxy read the session from a signed cookie; without it the
    // proxy has to self-fetch this app's own origin, which fails behind the CDN.
    cookieCache: {
      enabled: true,
      maxAge: 60,
    },
  },
  account: {
    encryptOAuthTokens: true, // Encrypt OAuth tokens before storing them in the database

    accountLinking: {
      enabled: true,
      // Trusted providers link without confirming email ownership, so only
      // Google is listed — it is the sole configured provider, and adding
      // email-password here would make it an account-takeover path.
      trustedProviders: ["google"],
      allowDifferentEmails: false,
    },
  },

  plugins: [
    username({
      // Usernames are the email's local part; the default validator rejects "-" and some college emails have it.
      usernameValidator: (value) => /^[a-zA-Z0-9._-]+$/.test(value),
    }),
    admin({
      defaultRole: "user",
      adminRole: ["admin"],
      defaultBanExpiresIn: 60 * 60 * 24 * 7, // 1 week
    }),
    haveIBeenPwned({
      customPasswordCompromisedMessage: "Please choose a more secure password.",
    }),
    tanstackStartCookies(),
  ], // make sure this is the last plugin (tanstackStartCookies) in the array
  telemetry: {
    enabled: false,
  },
} satisfies BetterAuthOptions;

export const auth = betterAuth(betterAuthOptions);

type getUserInfoReturnType = {
  email: string;
  username: string;
  other_roles: string[];
  department: string;
  name?: string;
  emailVerified: boolean;
  gender: string;
  other_emails?: string[];
  hostelId: string | null;
};

type FacultyType = {
  name: string;
  email: string;
  department: string;
};

// A failed lookup must not fall through to Staff, or faculty would be created as Staff for good.
async function findFacultyByEmail(email: string): Promise<FacultyType | null> {
  try {
    const [row] = await db
      .select({
        name: faculties.name,
        email: faculties.email,
        department: faculties.department,
      })
      .from(faculties)
      .where(sql`lower(${faculties.email}) = ${email.trim().toLowerCase()}`)
      .limit(1);
    return row ?? null;
  } catch (err) {
    throw new APIError("SERVICE_UNAVAILABLE", {
      code: APP_AUTH_ERROR_CODES.FACULTY_LOOKUP_FAILED,
      message: "Couldn't check the faculty directory, try again shortly",
      cause: { email, error: err },
    });
  }
}

/** Sign-up falls back to Staff when the faculty directory is unreachable; each sign-in corrects that. */
async function upgradeStaffToFaculty(user: { id: string; email: string }) {
  try {
    const [row] = await db
      .select({ otherRoles: users.other_roles })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);
    const roles = row?.otherRoles ?? [];
    if (
      !roles.includes(ROLES_ENUMS.STAFF) ||
      roles.includes(ROLES_ENUMS.FACULTY)
    )
      return;
    const faculty = await findFacultyByEmail(user.email);
    if (!faculty) return;
    await db
      .update(users)
      .set({
        other_roles: [
          ...roles.filter((r) => r !== ROLES_ENUMS.STAFF),
          ROLES_ENUMS.FACULTY,
        ],
        department: faculty.department,
        name: faculty.name.toUpperCase(),
      })
      .where(eq(users.id, user.id));
  } catch (err) {
    console.error("[auth]: staff to faculty check failed", err);
  }
}

/** Sign-up result lookup; `failed` means the database didn't answer, as opposed to no record. */
async function findSignUpResult(rollNo: string) {
  try {
    const [data] = await db
      .select({
        name: results.name,
        gender: results.gender,
        latestCgpi: results.latestCgpi,
      })
      .from(results)
      .where(eq(results.rollNo, rollNo))
      .limit(1);
    return { data: data ?? null, error: data ? false : "RESULT_NOT_FOUND" };
  } catch (err) {
    console.error("ERROR:[findSignUpResult]:", err);
    return { data: null, error: err, failed: true };
  }
}

async function getUserInfo(
  user: User & Record<string, unknown>
): Promise<getUserInfoReturnType> {
  const username = user.email.split("@")[0];
  const isStudent = isValidRollNumber(username);

  if (isStudent) {
    console.log("[getUserInfo]: Student detected:", username);

    // Decision (product): any verified college account can sign up. A missing or unreachable result only
    // means the official name and gender fill in later; each new batch signs up before its first result.
    const { data, failed } = await findSignUpResult(username);
    if (failed)
      console.error(
        "[getUserInfo]: result lookup failed, continuing",
        username
      );
    console.log(
      "[getUserInfo]:",
      data ? "Result found" : "Result not found",
      username
    );

    const hostelStudent = await getHostelStudent({
      rollNo: username,
      email: user.email,
      gender: data?.gender ?? "not_specified",
      name: data?.name ?? user.name,
      cgpi: data?.latestCgpi || 0,
    }).catch((err) => {
      console.error(
        "[getUserInfo]: hostel student link failed, continuing",
        err
      );
      return null;
    });

    return {
      other_roles: [ROLES_ENUMS.STUDENT],
      department: getDepartmentByRollNo(username) as string,
      name: data ? data.name.toUpperCase() : user.name,
      emailVerified: true,
      email: user.email,
      username,
      gender: hostelStudent?.gender || "not_specified",
      hostelId: toHostelId(hostelStudent?.hostelId),
    };
  }
  const faculty = await findFacultyByEmail(user.email).catch((err) => {
    console.error(
      "[getUserInfo]: faculty lookup failed, signing up as staff",
      err
    );
    return null;
  });

  if (faculty) {
    return {
      other_roles: [ROLES_ENUMS.FACULTY],
      department: faculty.department,
      name: faculty.name.toUpperCase(),
      emailVerified: true,
      email: user.email,
      username,
      gender: "not_specified",
      hostelId: null,
    };
  }
  return {
    other_roles: [ROLES_ENUMS.STAFF],
    department: "Staff",
    email: user.email,
    emailVerified: true,
    username,
    gender: "not_specified",
    hostelId: null,
  };
}

export type Session = typeof auth.$Infer.Session;
export type SessionUser = typeof auth.$Infer.Session.user;
