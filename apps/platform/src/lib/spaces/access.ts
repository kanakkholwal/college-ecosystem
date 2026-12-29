import { isAdminLike } from "~/auth/roles";
import { ROLES_ENUMS } from "~/constants";

type Viewer = { role?: string | null; other_roles?: readonly string[] } | null | undefined;

// Decision (product): Spaces are for students and admins only; faculty and staff use Announcements.
export function canUseSpaces(user: Viewer): boolean {
  if (!user) return false;
  return isAdminLike(user) || !!user.other_roles?.includes(ROLES_ENUMS.STUDENT);
}

export const ALIAS_UNSET = "not_specified";

export const hasAlias = (alias: string | null | undefined): alias is string =>
  !!alias && alias !== ALIAS_UNSET;
