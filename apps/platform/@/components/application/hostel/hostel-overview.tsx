"use client";

import {
  BedDouble,
  CircleCheck,
  FileSpreadsheet,
  History,
  Search,
  Tickets,
  Upload,
} from "lucide-react";
import {
  DashboardSection,
  SectionError,
} from "@/components/application/dashboard/primitives";
import {
  KpiCard,
  KpiGrid,
  KpiGridSkeleton,
} from "@/components/application/stats-card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { cn } from "@/lib/utils";
import { getHostelRooms } from "~/actions/hostel.allotment-process";
import { getPendingOutpasses } from "~/actions/warden.dashboard";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";
import type { HostelType, OutPassType } from "~/models/hostel_n_outpass";
import {
  FactList,
  FRAME,
  FrameState,
  OccupancyBar,
  Pill,
  REASON_LABEL,
  RowList,
  RowListSkeleton,
  shortDateTime,
  STAFF_ROLE_LABEL,
  TILE,
} from "./ui";
import { useHostelNumbers } from "./workspace";

const PENDING_PREVIEW = 5;

type OverviewHostel = Pick<
  HostelType,
  "_id" | "name" | "slug" | "gender" | "warden" | "administrators"
>;

/** Overview of one hostel: numbers first, then the queue and rooms, with actions and staff beside. */
export function HostelOverviewBody({
  hostel,
  base,
  side,
}: {
  hostel: OverviewHostel;
  /** `/[role]/h/[slug]`, the workspace the links open. */
  base: string;
  /** Replaces the default quick actions and staff column. */
  side?: React.ReactNode;
}) {
  return (
    <div className="@container flex flex-col gap-10">
      <ErrorBoundaryWithSuspense
        loadingFallback={<KpiGridSkeleton />}
        fallback={<SectionError what="Hostel numbers" />}
      >
        <HostelKpis slug={hostel.slug} base={base} />
      </ErrorBoundaryWithSuspense>
      <OverviewColumns
        main={
          <>
            <PendingSection slug={hostel.slug} base={base} />
            <OccupancySection hostelId={String(hostel._id)} base={base} />
          </>
        }
        side={
          side ?? (
            <>
              <HostelQuickActions base={base} />
              <StaffSection hostel={hostel} />
            </>
          )
        }
      />
    </div>
  );
}

/** Main column plus a 20rem side column from @5xl, as on the admin dashboard. */
export function OverviewColumns({
  main,
  side,
  sideLabel = "Hostel tools",
}: {
  main: React.ReactNode;
  side: React.ReactNode;
  sideLabel?: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-10 @5xl:grid-cols-[minmax(0,1fr)_20rem] @5xl:gap-6">
      <div className="flex min-w-0 flex-col gap-10">{main}</div>
      <aside className="flex min-w-0 flex-col gap-10" aria-label={sideLabel}>
        {side}
      </aside>
    </div>
  );
}

export function HostelKpis({ slug, base }: { slug: string; base: string }) {
  const s = useHostelNumbers(slug);
  const free = Math.max(0, s.beds - s.occupiedBeds);
  return (
    <KpiGrid label="Hostel numbers">
      <KpiCard
        label="Waiting for review"
        value={s.pendingOutpasses}
        hint={s.pendingOutpasses > 0 ? "Outpass requests" : "Queue is clear"}
        href={`${base}/outpass-requests`}
      />
      <KpiCard
        label="Out now"
        value={s.outNow}
        hint="Exited, not yet back"
        href={`${base}/outpass-logs?status=in_use`}
      />
      <KpiCard
        label="Residents"
        value={s.residents}
        hint={
          s.banned > 0
            ? `${s.banned} barred from outpasses`
            : "None barred from outpasses"
        }
        href={`${base}/students`}
      />
      <KpiCard
        label="Free beds"
        value={s.beds > 0 ? free : null}
        hint={
          s.beds > 0
            ? `${s.occupiedBeds} of ${s.beds} taken`
            : "Import rooms to track beds"
        }
        href={`${base}/rooms`}
      />
    </KpiGrid>
  );
}

export function PendingSection({ slug, base }: { slug: string; base: string }) {
  return (
    <DashboardSection
      id="pending"
      title="Waiting for review"
      description="Oldest requests first."
      viewAll={{ href: `${base}/outpass-requests`, label: "Open the queue" }}
    >
      <ErrorBoundaryWithSuspense
        loadingFallback={<RowListSkeleton rows={3} />}
        fallback={<SectionError what="Pending outpasses" />}
      >
        <PendingPreview slug={slug} base={base} />
      </ErrorBoundaryWithSuspense>
    </DashboardSection>
  );
}

function PendingPreview({ slug, base }: { slug: string; base: string }) {
  const res = useServerData(["hostel-pending-preview", slug], () =>
    getPendingOutpasses(slug, 1, PENDING_PREVIEW)
  );
  if (!res.ok) throw new Error(res.error);
  const requests = res.data;

  if (requests.length === 0) {
    return (
      <div className={FRAME}>
        <FrameState
          icon={<CircleCheck />}
          title="Queue is clear"
          description="New outpass requests from residents show up here."
        />
      </div>
    );
  }

  return (
    <ul
      aria-label="Oldest pending requests"
      className={cn(FRAME, "flex flex-col gap-1")}
    >
      {requests.map((request) => (
        <li key={request._id}>
          <Link
            href={`${base}/outpass-requests`}
            className={cn(
              TILE,
              "flex flex-col gap-2 px-4 py-3 outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-4 dark:hover:bg-muted"
            )}
          >
            <span className="min-w-0">
              <span className="block truncate text-body font-medium text-foreground">
                {request.student?.name ?? "Unknown student"}
              </span>
              <span className="block text-caption text-muted-foreground">
                <span className="font-mono">
                  {request.student?.rollNumber ?? "No roll number"}
                </span>
                , room {request.roomNumber}
              </span>
            </span>
            <span className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
              <Pill>
                {REASON_LABEL[request.reason as OutPassType["reason"]] ??
                  request.reason}
              </Pill>
              <span className="tabular-nums">
                Out {shortDateTime(request.expectedOutTime)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function OccupancySection({
  hostelId,
  base,
}: {
  hostelId: string;
  base: string;
}) {
  return (
    <DashboardSection
      id="occupancy"
      title="Rooms"
      description="Beds taken and rooms still open."
      viewAll={{ href: `${base}/rooms`, label: "Manage rooms" }}
    >
      <ErrorBoundaryWithSuspense
        loadingFallback={<OccupancySkeleton />}
        fallback={<SectionError what="Room occupancy" />}
      >
        <OccupancyCard hostelId={hostelId} base={base} />
      </ErrorBoundaryWithSuspense>
    </DashboardSection>
  );
}

function OccupancyCard({ hostelId, base }: { hostelId: string; base: string }) {
  const res = useServerData(["hostel-rooms", hostelId], () =>
    getHostelRooms(hostelId)
  );
  if (!res.ok) throw new Error(res.error);
  const rooms = res.data;

  if (rooms.length === 0) {
    return (
      <div className={FRAME}>
        <FrameState
          icon={<BedDouble />}
          title="No rooms yet"
          description="Import a sheet of room numbers and capacities to start tracking beds."
          action={
            <Link
              href={`${base}/rooms?view=import`}
              className="text-body font-medium text-primary hover:underline"
            >
              Import rooms
            </Link>
          }
        />
      </div>
    );
  }

  const beds = rooms.reduce((a, r) => a + r.capacity, 0);
  const taken = rooms.reduce((a, r) => a + r.occupied_seats, 0);
  const locked = rooms.filter((r) => r.isLocked).length;
  const full = rooms.filter(
    (r) => !r.isLocked && r.occupied_seats >= r.capacity
  ).length;
  const open = rooms.length - locked - full;
  const pct = beds > 0 ? Math.round((taken / beds) * 100) : 0;

  return (
    <div className={cn(FRAME, "grid grid-cols-1 gap-1 @2xl:grid-cols-3")}>
      <div className={cn(TILE, "flex flex-col gap-4 p-5 @2xl:col-span-3")}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-heading text-subheading font-medium tabular-nums text-foreground">
            {pct}% full
          </p>
          <p className="text-body tabular-nums text-muted-foreground">
            {taken.toLocaleString("en-IN")} of {beds.toLocaleString("en-IN")}{" "}
            beds taken
          </p>
        </div>
        <OccupancyBar taken={taken} total={beds} className="h-2.5" />
      </div>
      <RoomFigure
        label="Open rooms"
        value={open}
        href={`${base}/rooms?availability=free`}
      />
      <RoomFigure
        label="Full rooms"
        value={full}
        href={`${base}/rooms?availability=full`}
      />
      <RoomFigure
        label="Locked rooms"
        value={locked}
        href={`${base}/rooms?availability=locked`}
      />
    </div>
  );
}

function RoomFigure({
  label,
  value,
  href,
}: {
  label: string;
  value: number;
  href: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        TILE,
        "flex flex-col gap-1 p-4 outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-muted"
      )}
    >
      <span className="text-caption font-medium text-muted-foreground">
        {label}
      </span>
      <span className="font-heading text-heading-sm font-medium tabular-nums text-foreground">
        {value.toLocaleString("en-IN")}
      </span>
    </Link>
  );
}

function OccupancySkeleton() {
  return (
    <div
      className={cn(FRAME, "grid grid-cols-1 gap-1 @2xl:grid-cols-3")}
      aria-hidden="true"
    >
      <div className={cn(TILE, "flex flex-col gap-4 p-5 @2xl:col-span-3")}>
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-2.5 w-full rounded-full" />
      </div>
      {["a", "b", "c"].map((k) => (
        <div key={k} className={cn(TILE, "flex flex-col gap-2 p-4")}>
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-7 w-12" />
        </div>
      ))}
    </div>
  );
}

export function HostelQuickActions({ base }: { base: string }) {
  return (
    <DashboardSection id="quick-actions" title="Quick actions">
      <RowList
        label="Quick actions"
        rows={[
          {
            label: "Review outpasses",
            href: `${base}/outpass-requests`,
            Icon: Tickets,
          },
          { label: "Find a resident", href: `${base}/students`, Icon: Search },
          {
            label: "Outpass logs",
            href: `${base}/outpass-logs`,
            Icon: History,
          },
          {
            label: "Import residents",
            href: `${base}/students?view=import`,
            Icon: Upload,
          },
          {
            label: "Import rooms",
            href: `${base}/rooms?view=import`,
            Icon: BedDouble,
          },
          {
            label: "Allot rooms from a sheet",
            href: `${base}/allotment-by-excel`,
            Icon: FileSpreadsheet,
          },
        ]}
      />
    </DashboardSection>
  );
}

export function StaffSection({
  hostel,
}: {
  hostel: Pick<HostelType, "warden" | "administrators">;
}) {
  const staff = [
    { role: "Warden", name: hostel.warden?.name, email: hostel.warden?.email },
    ...(hostel.administrators ?? []).map((a) => ({
      role: STAFF_ROLE_LABEL[a.role] ?? a.role,
      name: a.name,
      email: a.email,
    })),
  ];
  return (
    <DashboardSection id="staff" title="Staff">
      <FactList
        label="Hostel staff"
        items={staff.map((person) => ({
          label: person.role,
          value: (
            <>
              <span className="block truncate">
                {person.name || "Name not set"}
              </span>
              {person.email && (
                <span className="block truncate text-caption font-normal text-muted-foreground">
                  {person.email}
                </span>
              )}
            </>
          ),
        }))}
      />
    </DashboardSection>
  );
}

/** Mirrors HostelOverviewBody. */
export function HostelOverviewSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true">
      <span className="sr-only">Loading the hostel overview</span>
      <KpiGridSkeleton />
      <OverviewColumns
        main={
          <>
            <SectionPlaceholder>
              <RowListSkeleton rows={3} />
            </SectionPlaceholder>
            <SectionPlaceholder>
              <OccupancySkeleton />
            </SectionPlaceholder>
          </>
        }
        side={
          <>
            <SectionPlaceholder>
              <RowListSkeleton rows={6} />
            </SectionPlaceholder>
            <SectionPlaceholder>
              <RowListSkeleton rows={2} />
            </SectionPlaceholder>
          </>
        }
      />
    </div>
  );
}

function SectionPlaceholder({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-56 max-w-full" />
      </div>
      {children}
    </div>
  );
}
