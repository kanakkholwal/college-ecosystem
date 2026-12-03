import { AccessNotice } from "@/components/application/hostel/ui";
import { ROLES_ENUMS } from "~/constants";
import { useServerData } from "~/lib/query";
import { isCampusWideFn } from "~/lib/hostel-access.fn";

const DIRECTORY_ROUTES: string[] = [
  ROLES_ENUMS.CHIEF_WARDEN,
  ROLES_ENUMS.ADMIN,
];

export const isDirectoryRole = (moderator: string) =>
  DIRECTORY_ROUTES.includes(moderator);

export default function HostelsLayout({
  children,
}: {
  children: React.ReactNode;
  params: { moderator: string };
}) {
  const campusWide = useServerData(["hostel-campus-wide"], () =>
    isCampusWideFn()
  );

  if (!campusWide) {
    return (
      <AccessNotice
        title="The hostel directory is for the chief warden and admins"
        description="Wardens can reach their own hostel from the dashboard."
      />
    );
  }
  return children;
}
