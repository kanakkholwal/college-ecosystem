import { notFound } from "@tanstack/react-router";
import { ALLOWED_ROLES, ROLES_ENUMS } from "~/constants";

// The parent layout already matched the session to this segment.
const NOT_ALLOWED_ROLES: string[] = [ROLES_ENUMS.STUDENT, ROLES_ENUMS.GUARD];

export default function HigherRolesLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { moderator: string };
}) {
  const { moderator } = params;
  if (
    !ALLOWED_ROLES.includes(moderator) ||
    NOT_ALLOWED_ROLES.includes(moderator)
  ) {
    throw notFound();
  }
  return children;
}
