import Page403 from "@/components/utils/403";
import { notFound } from "@tanstack/react-router";
import { isAdminLike } from "~/auth/roles";
import { ROLES_ENUMS } from "~/constants";
import { useSession } from "~/lib/session";

interface DashboardLayoutProps {
  children: React.ReactNode;
  params: { moderator: string };
}

export default function DashboardLayout({
  children,
  params,
}: DashboardLayoutProps) {
  const session = useSession();
  if (params.moderator !== ROLES_ENUMS.ADMIN) {
    throw notFound();
  }
  if (session && !isAdminLike(session.user)) {
    return <Page403 />;
  }
  return children;
}
