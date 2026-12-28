import { DoorOpen, Tickets } from "lucide-react";
import {
  DashboardHeader,
  DashboardRoot,
  EmptyNote,
  SectionError,
} from "@/components/application/dashboard/primitives";
import { greeting, useViewer } from "@/components/application/dashboard/viewer";
import {
  HostelQuickActions,
  OccupancySection,
  OverviewColumns,
  PendingSection,
  StaffSection,
} from "@/components/application/hostel/hostel-overview";
import { HOSTEL_KIND } from "@/components/application/hostel/ui";
import {
  KpiCard,
  KpiGrid,
  KpiGridSkeleton,
} from "@/components/application/stats-card";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { ButtonLink } from "@/components/utils/link";
import { getHostelByUser } from "~/actions/hostel.core";
import { getWardenDashboardStats } from "~/actions/warden.dashboard";
import { useServerData } from "~/lib/query";
import { HostelCookieSetter } from "./dashboard-client";

export default function WardenDashboard({ role }: { role: string }) {
  const viewer = useViewer();
  const { success, message, hostel } = useServerData(
    ["dashboards/warden.dashboard/WardenDashboard", role],
    () => getHostelByUser()
  );

  if (!success || !hostel) {
    return (
      <DashboardRoot>
        <DashboardHeader title={greeting(viewer?.name)} />
        <EmptyNote
          icon={<DoorOpen />}
          title="No hostel assigned"
          description={message || "You are not assigned to any hostel yet."}
        />
      </DashboardRoot>
    );
  }

  const base = `/${role}/h/${hostel.slug}`;
  const kind = HOSTEL_KIND[hostel.gender as keyof typeof HOSTEL_KIND];

  return (
    <DashboardRoot>
      <HostelCookieSetter hostelSlug={hostel.slug} />
      <DashboardHeader
        title={greeting(viewer?.name)}
        context={`${hostel.name}, ${kind?.long.toLowerCase() ?? "hostel"}. Warden: ${hostel.warden.name}.`}
        actions={
          <>
            <ButtonLink href={base} variant="outline">
              Open hostel
            </ButtonLink>
            <ButtonLink href={`${base}/outpass-requests`} variant="default">
              <Tickets aria-hidden="true" />
              Review outpasses
            </ButtonLink>
          </>
        }
      />

      <ErrorBoundaryWithSuspense
        loadingFallback={<KpiGridSkeleton />}
        fallback={<SectionError what="Hostel numbers" />}
      >
        <WardenKpis slug={hostel.slug} base={base} />
      </ErrorBoundaryWithSuspense>

      <OverviewColumns
        main={
          <>
            <PendingSection slug={hostel.slug} base={base} />
            <OccupancySection hostelId={String(hostel._id)} base={base} />
          </>
        }
        side={
          <>
            <HostelQuickActions base={base} />
            <StaffSection hostel={hostel} />
          </>
        }
      />
    </DashboardRoot>
  );
}

function WardenKpis({ slug, base }: { slug: string; base: string }) {
  const res = useServerData(
    ["dashboards/warden.dashboard/WardenKpis", slug, base],
    () => getWardenDashboardStats(slug)
  );
  if (!res.ok) throw new Error(res.error);
  const stats = res.data;
  return (
    <KpiGrid>
      <KpiCard
        label="Waiting for review"
        value={stats.pendingOutpasses}
        hint={
          stats.pendingOutpasses > 0
            ? "Outpass requests right now"
            : "Queue is clear"
        }
        href={`${base}/outpass-requests`}
      />
      <KpiCard
        label="Out now"
        value={stats.activeOutpasses}
        hint="Outpass in use, not yet back"
        href={`${base}/outpass-logs?status=in_use`}
      />
      <KpiCard
        label="Residents"
        value={stats.totalStudents}
        hint="Students allotted to this hostel"
        href={`${base}/students`}
      />
      <KpiCard
        label="Outpass bans"
        value={stats.bannedStudents}
        hint="Residents currently blocked from outpasses"
        href={`${base}/students?status=banned`}
      />
    </KpiGrid>
  );
}
