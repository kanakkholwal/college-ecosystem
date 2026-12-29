import { isAdminLike } from "~/auth/roles";
import { getProgrammeByIdentifier, ROLES_ENUMS } from "~/constants";

type Viewer = {
  role?: string | null;
  other_roles?: readonly string[];
  username?: string | null;
};

// Decision (product): staff post to anyone; CRs post only to their own department and year.
const STAFF_POSTERS: readonly string[] = [
  ROLES_ENUMS.FACULTY,
  ROLES_ENUMS.HOD,
  ROLES_ENUMS.WARDEN,
  ROLES_ENUMS.ASSISTANT_WARDEN,
  ROLES_ENUMS.CHIEF_WARDEN,
];

export type PosterKind = "staff" | "cr" | null;

export function posterKind(user: Viewer | null | undefined): PosterKind {
  if (!user) return null;
  if (isAdminLike(user)) return "staff";
  const roles = user.other_roles ?? [];
  if (roles.some((r) => STAFF_POSTERS.includes(r))) return "staff";
  if (roles.includes(ROLES_ENUMS.CR)) return "cr";
  return null;
}

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  faculty: "Faculty",
  hod: "HoD",
  warden: "Warden",
  assistant_warden: "Assistant warden",
  chief_warden: "Chief warden",
  cr: "Class representative",
};

/** The role shown next to the poster's name, most senior first. */
export function posterRoleLabel(user: Viewer): string {
  if (isAdminLike(user)) return "Admin";
  const roles = user.other_roles ?? [];
  const found = [...STAFF_POSTERS, ROLES_ENUMS.CR].find((r) =>
    roles.includes(r)
  );
  return found ? ROLE_LABELS[found] : "Staff";
}

const ROLL = /^(\d{2})([a-z]{2,4})\d{3}$/i;

/**
 * Year of study from a roll number like 21dec026, or null for staff and graduates. The academic
 * year turns over in July, so January of a batch's second calendar year is still its first year.
 */
export function studyYear(
  username: string | null | undefined,
  now = new Date()
): number | null {
  const match = username?.match(ROLL);
  if (!match) return null;
  const start = 2000 + Number(match[1]);
  const academicStart =
    now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  const year = academicStart - start + 1;
  const duration = getProgrammeByIdentifier(
    match[2].toLowerCase(),
    false
  ).duration;
  return year >= 1 && year <= duration ? year : null;
}

export const STUDY_YEARS = [1, 2, 3, 4, 5] as const;

export const AUDIENCE_ROLES = [
  { value: ROLES_ENUMS.STUDENT, label: "Students" },
  { value: ROLES_ENUMS.FACULTY, label: "Faculty" },
  { value: ROLES_ENUMS.HOD, label: "HoDs" },
  { value: ROLES_ENUMS.WARDEN, label: "Wardens" },
  { value: ROLES_ENUMS.CR, label: "CRs" },
] as const;
