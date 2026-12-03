import { ROLES_ENUMS } from "~/constants";

// Client-safe: guards.ts imports the auth server, which must stay out of the browser bundle.
export const ADMIN_ROLES: readonly string[] = [
  ROLES_ENUMS.ADMIN,
  ROLES_ENUMS.MODERATOR,
];

export function isAdminLike(user: { role?: string | null } | null | undefined) {
  return !!user?.role && ADMIN_ROLES.includes(user.role);
}
