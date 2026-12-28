import { KpiGridSkeleton } from "@/components/application/stats-card";
import {
  FRAME,
  FrameRowsSkeleton,
  TILE,
} from "@/components/application/hostel/ui";
import {
  WorkspaceHeadSkeleton,
  WorkspacePage,
} from "@/components/application/hostel/workspace";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function AllotmentBodySkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <span className="sr-only">Loading room selection</span>
      <div className={FRAME}>
        <div className={cn(TILE, "flex flex-col gap-5 p-5")}>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <Skeleton className="h-9 w-96 max-w-full rounded-full" />
        </div>
      </div>
      <KpiGridSkeleton />
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className={cn(FRAME, "@container flex flex-col gap-1")}>
          <FrameRowsSkeleton rows={4} />
        </div>
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <WorkspacePage>
      <WorkspaceHeadSkeleton />
      <AllotmentBodySkeleton />
    </WorkspacePage>
  );
}
