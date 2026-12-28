import { KpiGridSkeleton } from "@/components/application/stats-card";
import { Skeleton } from "@/components/ui/skeleton";
import { PAGE_SIZES } from "./shared";
import { UsersResultsSkeleton } from "./users-table";

export function HeaderSkeleton({ action = true }: { action?: boolean }) {
  return (
    <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-end @2xl:justify-between">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      {action && <Skeleton className="h-9 w-28 rounded-lg" />}
    </div>
  );
}

export default function UsersLoading() {
  return (
    <div className="@container flex w-full flex-col gap-8" aria-busy="true">
      <span className="sr-only">Loading users</span>
      <HeaderSkeleton />
      <KpiGridSkeleton />
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 @3xl:flex-row">
          <Skeleton className="h-9 flex-1 rounded-lg" />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-48 rounded-lg" />
            <Skeleton className="h-9 w-48 rounded-lg" />
          </div>
        </div>
        <UsersResultsSkeleton rows={PAGE_SIZES[0]} />
      </div>
    </div>
  );
}
