import { DashboardRoot } from "@/components/application/dashboard/primitives";
import { KpiGridSkeleton } from "@/components/application/stats-card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { FlaggedSkeleton } from "./_components/flagged";
import { FRAME, TILE } from "./_components/job-ui";

export function HeaderSkeleton({ actions = 2 }: { actions?: number }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-3">
        <Skeleton className="size-11 shrink-0 rounded-xl" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-5 w-80 max-w-full" />
        </div>
      </div>
      <div className="flex gap-2">
        {Array.from({ length: actions }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
          <Skeleton key={i} className="h-9 w-36 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

export function SectionHeadSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-4 w-72 max-w-full" />
    </div>
  );
}

export function JobTileSkeleton() {
  return (
    <div className={cn(TILE, "flex flex-col gap-4 p-4")}>
      <div className="flex items-start gap-3">
        <Skeleton className="size-9 shrink-0 rounded-lg" />
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-full" />
        </div>
      </div>
      <Skeleton className="h-9 w-full rounded-lg" />
    </div>
  );
}

export default function AdminResultLoading() {
  return (
    <DashboardRoot>
      <span className="sr-only" role="status">
        Loading results
      </span>
      <HeaderSkeleton />
      <KpiGridSkeleton />
      <div className="grid grid-cols-1 gap-10 @5xl:grid-cols-[minmax(0,1fr)_20rem] @5xl:gap-6">
        <div className="flex min-w-0 flex-col gap-10">
          <div className="flex flex-col gap-4">
            <SectionHeadSkeleton />
            <div className="flex gap-2">
              <Skeleton className="h-10 flex-1 rounded-lg" />
              <Skeleton className="h-10 w-24 rounded-lg" />
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <SectionHeadSkeleton />
            <FlaggedSkeleton />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-10">
          <div className="flex flex-col gap-4">
            <SectionHeadSkeleton />
            <div className={cn(FRAME, "flex flex-col gap-1")}>
              <JobTileSkeleton />
              <JobTileSkeleton />
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <SectionHeadSkeleton />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </DashboardRoot>
  );
}
