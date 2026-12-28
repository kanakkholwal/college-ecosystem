import { Building2, List } from "lucide-react";
import {
  DashboardHeader,
  DashboardRoot,
  DashboardSection,
  SectionError,
} from "@/components/application/dashboard/primitives";
import { greeting, useViewer } from "@/components/application/dashboard/viewer";
import {
  HostelRows,
  HostelRowsSkeleton,
} from "@/components/application/hostel/hostel-card";
import { OverviewColumns } from "@/components/application/hostel/hostel-overview";
import {
  FRAME,
  FrameState,
  HOSTEL_KIND,
  RowList,
  RowListSkeleton,
  TILE,
} from "@/components/application/hostel/ui";
import {
  KpiCard,
  KpiGrid,
  KpiGridSkeleton,
} from "@/components/application/stats-card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { cn } from "@/lib/utils";
import { getHostelsStats } from "~/actions/hostel.core";
import { useServerData } from "~/lib/query";
import type { HostelType } from "~/models/hostel_n_outpass";
import {
  HostelDirectoryActions,
  ImportFromSiteButton,
} from "../hostels/client";

const KINDS: HostelType["gender"][] = ["male", "female", "guest_hostel"];
const KIND_TONES = ["bg-chart-1", "bg-chart-2", "bg-chart-3"];

export default function ChiefWardenDashboard({ role }: { role: string }) {
  const viewer = useViewer();

  return (
    <DashboardRoot>
      <DashboardHeader
        title={greeting(viewer?.name)}
        context="Campus residency at a glance: hostels, the people running them, and who lives where."
        actions={<HostelDirectoryActions />}
      />

      <ErrorBoundaryWithSuspense
        loadingFallback={<ChiefWardenSkeleton />}
        fallback={<SectionError what="Hostel directory" />}
      >
        <CampusOverview role={role} />
      </ErrorBoundaryWithSuspense>
    </DashboardRoot>
  );
}

function CampusOverview({ role }: { role: string }) {
  const response = useServerData(
    ["dashboards/chief_warden.dashboard/HostelOverview", role],
    () => getHostelsStats()
  );
  if (!response.ok) throw new Error("Failed to load hostels");
  const hostels = response.data.hostels;
  const count = (gender: HostelType["gender"]) =>
    hostels.filter((h) => h.gender === gender).length;
  const administrators = hostels.reduce(
    (acc, h) => acc + (h.administrators?.length ?? 0),
    0
  );

  return (
    <>
      <KpiGrid className="@4xl:grid-cols-3">
        <KpiCard
          label="Hostels"
          value={hostels.length}
          hint={`${count("male")} boys, ${count("female")} girls, ${count("guest_hostel")} guest`}
          href={`/${role}/hostels`}
        />
        <KpiCard
          label="Hostel staff"
          value={hostels.length + administrators}
          hint={`${hostels.length} wardens and ${administrators} administrators`}
        />
        <KpiCard
          label="Residents"
          value={response.data.totalStudents}
          hint="Hostel student records, all hostels"
        />
      </KpiGrid>

      <OverviewColumns
        sideLabel="Campus tools"
        main={
          <DashboardSection
            id="hostels"
            title="Hostels"
            description="Live occupancy and requests waiting in each hostel."
            viewAll={
              hostels.length > 0
                ? { href: `/${role}/hostels`, label: "Manage hostels" }
                : undefined
            }
          >
            <div className={FRAME}>
              {hostels.length === 0 ? (
                <FrameState
                  icon={<Building2 />}
                  title="No hostels yet"
                  description="Import the hostels listed on the college site, or add one by hand."
                  action={<ImportFromSiteButton />}
                />
              ) : (
                <HostelRows
                  hostels={hostels}
                  hrefFor={(slug) => `/${role}/hostels/${slug}`}
                />
              )}
            </div>
          </DashboardSection>
        }
        side={
          <>
            <DashboardSection id="quick-actions" title="Quick actions">
              <RowList
                label="Quick actions"
                rows={[
                  {
                    label: "Hostel directory",
                    href: `/${role}/hostels`,
                    Icon: List,
                  },
                  {
                    label: "Boys' hostels",
                    href: `/${role}/hostels?type=male`,
                    Icon: Building2,
                    value: count("male"),
                  },
                  {
                    label: "Girls' hostels",
                    href: `/${role}/hostels?type=female`,
                    Icon: Building2,
                    value: count("female"),
                  },
                ]}
              />
            </DashboardSection>
            <DashboardSection id="kinds" title="By type">
              <div className={FRAME}>
                <div className={cn(TILE, "p-5")}>
                  <KindShare
                    items={KINDS.map((kind) => ({
                      label: HOSTEL_KIND[kind].short,
                      value: count(kind),
                    }))}
                  />
                </div>
              </div>
            </DashboardSection>
          </>
        }
      />
    </>
  );
}

function KindShare({ items }: { items: { label: string; value: number }[] }) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total === 0) {
    return <p className="text-body text-muted-foreground">No hostels yet</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <div
        className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full"
        aria-hidden="true"
      >
        {items.map((item, i) =>
          item.value > 0 ? (
            <span
              key={item.label}
              className={cn("h-full", KIND_TONES[i])}
              style={{ width: `${(item.value / total) * 100}%` }}
            />
          ) : null
        )}
      </div>
      <ul className="flex flex-col gap-1.5 text-body">
        {items.map((item, i) => (
          <li key={item.label} className="flex items-center gap-2">
            <span
              className={cn("size-2 rounded-full", KIND_TONES[i])}
              aria-hidden="true"
            />
            <span className="flex-1 text-foreground">{item.label}</span>
            <span className="tabular-nums text-muted-foreground">
              {item.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChiefWardenSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true">
      <span className="sr-only">Loading hostels</span>
      <KpiGridSkeleton count={3} />
      <OverviewColumns
        main={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-6 w-28" />
            <div className={FRAME}>
              <HostelRowsSkeleton rows={4} />
            </div>
          </div>
        }
        side={
          <>
            <div className="flex flex-col gap-4">
              <Skeleton className="h-6 w-32" />
              <RowListSkeleton rows={3} />
            </div>
            <div className="flex flex-col gap-4">
              <Skeleton className="h-6 w-20" />
              <RowListSkeleton rows={2} />
            </div>
          </>
        }
      />
    </div>
  );
}
