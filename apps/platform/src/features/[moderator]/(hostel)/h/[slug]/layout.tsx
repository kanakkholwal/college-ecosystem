import { HostelCookieSetter } from "app/[moderator]/dashboards/dashboard-client";
import { notFound } from "@tanstack/react-router";
import { AccessNotice } from "@/components/application/hostel/ui";
import { HostelWorkspaceHeader } from "@/components/application/hostel/workspace";
import { checkHostelManagerFn } from "~/lib/hostel-access.fn";
import { useServerData } from "~/lib/query";

interface HostelLayoutProps {
  children: React.ReactNode;
  params: { moderator: string; slug: string };
}

// Every hostel sub-route (including client pages) is gated here, not only in its actions.
export default function HostelLayout({ children, params }: HostelLayoutProps) {
  const { moderator, slug } = params;
  const access = useServerData(["hostel-manager", slug], () =>
    checkHostelManagerFn({ data: slug })
  );

  if (!access.ok) {
    if (access.status === 404) throw notFound();
    return (
      <AccessNotice
        title="You can't manage this hostel"
        description="Only its warden, assistant wardens and MMCA listed on the hostel record, the chief warden and admins can open these pages."
      />
    );
  }

  return (
    <div className="@container flex flex-col gap-8">
      <HostelWorkspaceHeader hostel={access.hostel} moderator={moderator} />
      {children}
      {moderator !== "chief_warden" && <HostelCookieSetter hostelSlug={slug} />}
    </div>
  );
}
