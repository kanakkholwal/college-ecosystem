"use client";

import { BedDouble, Building2, Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { getHostelRoutes } from "@/constants/links";
import { cn } from "@/lib/utils";
import { getHostelOverview } from "~/actions/hostel.core";
import { useServerData } from "~/lib/query";
import { Link, usePathname } from "~/lib/router";
import type { HostelType } from "~/models/hostel_n_outpass";
import { DataFrame, FrameRowsSkeleton, HOSTEL_KIND, Pill } from "./ui";

/** Shared with the overview KPIs and the directory rows, so one fetch serves all three. */
export const useHostelNumbers = (slug: string) => {
  const res = useServerData(["hostel-overview", slug], () =>
    getHostelOverview(slug)
  );
  if (!res.ok) throw new Error(res.error);
  return res.data;
};

// ErrorBoundary swaps a null fallback for its error banner.
const QUIET = <span hidden />;

const SECTIONS = [
  { path: "", label: "Overview" },
  { path: "/outpass-requests", label: "Requests" },
  { path: "/outpass-logs", label: "Logs" },
  { path: "/students", label: "Residents" },
  { path: "/rooms", label: "Rooms" },
  { path: "/allotment", label: "Room selection" },
  { path: "/allotment-by-excel", label: "Allot from sheet" },
] as const;

/** Hostel name, kind and headline counts above the in-hostel tabs. Renders the page h1. */
export function HostelWorkspaceHeader({
  hostel,
  moderator,
  actions,
  nav = true,
}: {
  hostel: Pick<HostelType, "name" | "slug" | "gender">;
  moderator: string;
  actions?: React.ReactNode;
  /** The directory's detail page shows the header without the workspace tabs. */
  nav?: boolean;
}) {
  const kind = HOSTEL_KIND[hostel.gender];
  return (
    <div className="@container flex flex-col gap-5">
      <header className="flex flex-col gap-4 @2xl:flex-row @2xl:items-start @2xl:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-card text-primary">
            <Building2 className="size-5" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="text-balance text-heading-sm font-medium text-foreground @2xl:text-heading">
              {hostel.name}
            </h1>
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill>{kind?.long ?? "Hostel"}</Pill>
              <ErrorBoundaryWithSuspense
                loadingFallback={<CountPillsSkeleton />}
                fallback={QUIET}
              >
                <CountPills slug={hostel.slug} />
              </ErrorBoundaryWithSuspense>
            </div>
          </div>
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </header>
      {nav && <HostelNav moderator={moderator} slug={hostel.slug} />}
    </div>
  );
}

function CountPills({ slug }: { slug: string }) {
  const s = useHostelNumbers(slug);
  return (
    <>
      <Pill Icon={Users} className="font-normal">
        <span className="font-medium tabular-nums">
          {s.residents.toLocaleString("en-IN")}
        </span>
        residents
      </Pill>
      <Pill Icon={BedDouble} className="font-normal">
        {s.rooms > 0 ? (
          <>
            <span className="font-medium tabular-nums">
              {Math.max(0, s.beds - s.occupiedBeds).toLocaleString("en-IN")}
            </span>
            of {s.beds.toLocaleString("en-IN")} beds free
          </>
        ) : (
          "No rooms yet"
        )}
      </Pill>
    </>
  );
}

function CountPillsSkeleton() {
  return (
    <>
      <Skeleton className="h-6 w-28 rounded-full" />
      <Skeleton className="h-6 w-36 rounded-full" />
    </>
  );
}

function PendingBadge({ slug }: { slug: string }) {
  const { pendingOutpasses } = useHostelNumbers(slug);
  if (pendingOutpasses === 0) return null;
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-warning/15 px-1.5 text-caption font-medium tabular-nums text-warning">
      {pendingOutpasses}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

/** In-hostel tabs as links; sections the sidebar marks disabled stay hidden unless open. */
export function HostelNav({
  moderator,
  slug,
}: {
  moderator: string;
  slug: string;
}) {
  const pathname = usePathname().replace(/\/$/, "");
  const base = `/${moderator}/h/${slug}`;
  const disabled = new Set(
    getHostelRoutes(moderator, slug)
      .filter((route) => route.disabled)
      .map((route) => route.href)
  );
  const isActive = (path: string) =>
    path === "" ? pathname === base : pathname.startsWith(`${base}${path}`);
  const items = SECTIONS.filter(
    (s) => !disabled.has(`${base}${s.path}`) || isActive(s.path)
  );

  return (
    <nav aria-label="Hostel sections" className="-mx-1 overflow-x-auto px-1">
      <ul className="flex w-max items-center gap-0.5 rounded-full bg-foreground/[0.06] p-1">
        {items.map((section) => {
          const active = isActive(section.path);
          return (
            <li key={section.path}>
              <Link
                href={`${base}${section.path}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-body font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-background text-foreground shadow-(--surface-shadow) dark:bg-popover"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {section.label}
                {section.path === "/outpass-requests" && (
                  <ErrorBoundaryWithSuspense
                    loadingFallback={null}
                    fallback={QUIET}
                  >
                    <PendingBadge slug={slug} />
                  </ErrorBoundaryWithSuspense>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Title row of a hostel sub-page; the hostel name above it is the h1. */
export function WorkspaceHead({
  title,
  description,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 @2xl:flex-row @2xl:items-end @2xl:justify-between">
      <div className="min-w-0 space-y-1">
        <h2 className="text-balance text-subheading font-medium text-foreground">
          {title}
        </h2>
        {description && (
          <div className="max-w-2xl text-pretty text-body text-muted-foreground">
            {description}
          </div>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}

export function WorkspacePage({ children }: { children: React.ReactNode }) {
  return <div className="@container flex flex-col gap-6">{children}</div>;
}

export function WorkspaceHeadSkeleton({ action = true }: { action?: boolean }) {
  return (
    <div className="flex flex-col gap-3 @2xl:flex-row @2xl:items-end @2xl:justify-between">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {action && <Skeleton className="h-9 w-36 rounded-lg" />}
    </div>
  );
}

/** Header and tabs placeholder, while hostel access is checked. */
export function HostelWorkspaceHeaderSkeleton({
  nav = true,
}: {
  nav?: boolean;
}) {
  return (
    <div className="flex flex-col gap-5" aria-hidden="true">
      <div className="flex items-start gap-3">
        <Skeleton className="size-11 shrink-0 rounded-xl" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-64 max-w-full @2xl:h-9" />
          <div className="flex gap-1.5">
            <Skeleton className="h-6 w-24 rounded-full" />
            <CountPillsSkeleton />
          </div>
        </div>
      </div>
      {nav && <Skeleton className="h-10 w-full max-w-2xl rounded-full" />}
    </div>
  );
}

/** Sub-page title plus a list frame with toolbar placeholders. */
export function ListPageSkeleton({
  filters = 2,
  children,
}: {
  filters?: number;
  /** Anything between the title and the list, such as a KPI strip. */
  children?: React.ReactNode;
}) {
  return (
    <WorkspacePage>
      <WorkspaceHeadSkeleton />
      {children}
      <DataFrame
        label="Loading"
        toolbar={
          <>
            <Skeleton className="h-8 w-full max-w-xs rounded-md bg-muted" />
            {Array.from({ length: filters }, (_, i) => `f${i}`).map((k) => (
              <Skeleton key={k} className="h-8 w-48 rounded-full bg-muted" />
            ))}
          </>
        }
      >
        <FrameRowsSkeleton rows={8} />
      </DataFrame>
    </WorkspacePage>
  );
}
