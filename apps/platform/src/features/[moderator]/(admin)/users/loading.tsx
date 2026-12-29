import { KpiGridSkeleton } from "@/components/application/stats-card";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardHeaderSkeleton } from "~/features/[moderator]/dashboards/skeletons";
import { PAGE_SIZES } from "./shared";
import { UsersResultsSkeleton } from "./users-table";

export default function UsersLoading() {
  return (
    <div className="@container flex w-full flex-col gap-8" aria-busy="true">
      <span className="sr-only">Loading users</span>
      <DashboardHeaderSkeleton actions={2} />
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
