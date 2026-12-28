"use client";

import { ArrowRight, Building2, Clock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { cn } from "@/lib/utils";
import { Link } from "~/lib/router";
import type { HostelType } from "~/models/hostel_n_outpass";
import { HOSTEL_KIND, OccupancyBar, Pill, TILE } from "./ui";
import { useHostelNumbers } from "./workspace";

type DirectoryHostel = Pick<
  HostelType,
  "slug" | "name" | "gender" | "warden" | "administrators"
>;

const ROW =
  "group grid grid-cols-[2.5rem_minmax(0,1fr)_1rem] items-center gap-x-3 gap-y-2 px-4 py-3 @3xl:grid-cols-[2.5rem_minmax(0,1fr)_14rem_13rem_1rem] @3xl:gap-x-5";

/** Hostels as raised rows: kind, warden and live occupancy. Place inside a FRAME. */
export function HostelRows({
  hostels,
  hrefFor,
  label = "Hostels",
}: {
  hostels: DirectoryHostel[];
  hrefFor: (slug: string) => string;
  label?: string;
}) {
  return (
    <ul aria-label={label} className="@container flex flex-col gap-1">
      {hostels.map((hostel) => {
        const staff = hostel.administrators?.length ?? 0;
        return (
          <li key={hostel.slug}>
            <Link
              href={hrefFor(hostel.slug)}
              className={cn(
                TILE,
                ROW,
                "outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-muted"
              )}
            >
              <span className="grid size-10 place-items-center rounded-lg bg-card text-muted-foreground transition-colors duration-150 group-hover:text-primary">
                <Building2 className="size-5" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="truncate text-body font-medium text-foreground">
                  {hostel.name}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <Pill>{HOSTEL_KIND[hostel.gender]?.short ?? "Hostel"}</Pill>
                  <ErrorBoundaryWithSuspense
                    loadingFallback={null}
                    fallback={<span hidden />}
                  >
                    <PendingPill slug={hostel.slug} />
                  </ErrorBoundaryWithSuspense>
                </span>
              </span>
              <ArrowRight
                className="size-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 @3xl:order-last"
                aria-hidden="true"
              />
              <span className="col-span-full min-w-0 text-body @3xl:col-span-1">
                <span className="block truncate text-foreground">
                  {hostel.warden?.name || "Warden not assigned"}
                </span>
                <span className="block truncate text-caption text-muted-foreground">
                  {staff > 0
                    ? `Warden, with ${staff} other staff`
                    : "Warden, no other staff"}
                </span>
              </span>
              <span className="col-span-full @3xl:col-span-1">
                <ErrorBoundaryWithSuspense
                  loadingFallback={<OccupancySkeleton />}
                  fallback={
                    <span className="text-caption text-muted-foreground">
                      Occupancy unavailable
                    </span>
                  }
                >
                  <Occupancy slug={hostel.slug} />
                </ErrorBoundaryWithSuspense>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function PendingPill({ slug }: { slug: string }) {
  const { pendingOutpasses } = useHostelNumbers(slug);
  if (pendingOutpasses === 0) return null;
  return (
    <Pill Icon={Clock} tone="text-warning">
      {pendingOutpasses} waiting
    </Pill>
  );
}

function Occupancy({ slug }: { slug: string }) {
  const s = useHostelNumbers(slug);
  return (
    <span className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-2 text-caption tabular-nums">
        <span className="text-foreground">
          <span className="font-medium">
            {s.residents.toLocaleString("en-IN")}
          </span>{" "}
          residents
        </span>
        <span className="text-muted-foreground">
          {s.beds > 0 ? `${s.occupiedBeds} of ${s.beds} beds` : "No rooms yet"}
        </span>
      </span>
      <OccupancyBar taken={s.occupiedBeds} total={s.beds} />
    </span>
  );
}

function OccupancySkeleton() {
  return (
    <span className="flex flex-col gap-1.5" aria-hidden="true">
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-1.5 w-full rounded-full" />
    </span>
  );
}

export function HostelRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="@container flex flex-col gap-1" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => `h${i}`).map((k) => (
        <div key={k} className={cn(TILE, ROW)}>
          <Skeleton className="size-10 rounded-lg" />
          <span className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-48 max-w-full" />
            <Skeleton className="h-5 w-14 rounded-full" />
          </span>
          <span className="@3xl:order-last" />
          <span className="col-span-full flex flex-col gap-1.5 @3xl:col-span-1">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-28" />
          </span>
          <span className="col-span-full @3xl:col-span-1">
            <OccupancySkeleton />
          </span>
        </div>
      ))}
    </div>
  );
}
