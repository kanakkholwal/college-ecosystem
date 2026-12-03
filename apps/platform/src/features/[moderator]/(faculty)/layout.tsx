import Page403 from "@/components/utils/403";
import { notFound } from "@tanstack/react-router";
import { ALLOWED_ROLES, ROLES_ENUMS } from "~/constants";
import { useSession } from "~/lib/session";

const ONLY_ALLOWED_ROLES = [ROLES_ENUMS.FACULTY, ROLES_ENUMS.HOD];

interface DashboardLayoutProps {
  children: React.ReactNode;
  params: { moderator: string };
}

export default function DashboardLayout({
  children,
  params,
}: DashboardLayoutProps) {
  const session = useSession();
  const moderator = params.moderator as (typeof ALLOWED_ROLES)[number];
  if (
    !ALLOWED_ROLES.includes(moderator) ||
    !ONLY_ALLOWED_ROLES.includes(
      moderator as (typeof ONLY_ALLOWED_ROLES)[number]
    )
  ) {
    throw notFound();
  }

  if (
    !(
      (session?.user.other_roles.some((role) =>
        ALLOWED_ROLES.includes(role as (typeof ALLOWED_ROLES)[number])
      ) &&
        ALLOWED_ROLES.includes(moderator)) ||
      session?.user?.role === ROLES_ENUMS.ADMIN
    )
  ) {
    return <Page403 />;
  }

  return children;
}
