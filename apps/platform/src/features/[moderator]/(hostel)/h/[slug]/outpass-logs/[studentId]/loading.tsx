import { OverviewColumns } from "@/components/application/hostel/hostel-overview";
import {
  FRAME,
  RowListSkeleton,
  TILE,
} from "@/components/application/hostel/ui";
import {
  WorkspaceHeadSkeleton,
  WorkspacePage,
} from "@/components/application/hostel/workspace";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function Loading() {
  return (
    <WorkspacePage>
      <span className="sr-only" aria-live="polite">
        Loading outpass history
      </span>
      <WorkspaceHeadSkeleton />
      <OverviewColumns
        main={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-6 w-40" />
            <div className={cn(FRAME, "flex flex-col gap-1")}>
              {["a", "b", "c", "d"].map((k) => (
                <div key={k} className={cn(TILE, "flex gap-3 px-4 py-3")}>
                  <Skeleton className="size-8 rounded-full" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-56 max-w-full" />
                    <Skeleton className="h-4 w-72 max-w-full" />
                    <Skeleton className="h-8 w-64 max-w-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        }
        side={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-6 w-28" />
            <RowListSkeleton rows={6} />
          </div>
        }
      />
    </WorkspacePage>
  );
}
