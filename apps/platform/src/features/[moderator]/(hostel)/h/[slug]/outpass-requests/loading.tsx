import { Skeleton } from "@/components/ui/skeleton";
import { FRAME, TILE } from "@/components/application/hostel/ui";
import {
  WorkspaceHeadSkeleton,
  WorkspacePage,
} from "@/components/application/hostel/workspace";
import { cn } from "@/lib/utils";
import { OUTPASS_STATUS } from "~/constants/hostel.outpass";

export function QueueSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <span className="sr-only">Loading requests</span>
      <div
        className={cn(
          FRAME,
          "grid grid-cols-2 gap-1 @xl:grid-cols-3 @4xl:grid-cols-5"
        )}
      >
        {OUTPASS_STATUS.map((s, i) => (
          <div
            key={s}
            className={cn(
              "flex flex-col gap-2 rounded-xl px-4 py-3",
              i === 0 && TILE
            )}
          >
            <Skeleton className={cn("h-3.5 w-16", i > 0 && "bg-muted")} />
            <Skeleton className={cn("h-7 w-10", i > 0 && "bg-muted")} />
          </div>
        ))}
      </div>
      <div className={cn(FRAME, "flex flex-col gap-1")}>
        <Skeleton className="m-2 h-5 w-40 bg-muted" />
        {["a", "b", "c"].map((k) => (
          <div
            key={k}
            className={cn(
              TILE,
              "flex flex-col gap-3 p-4 @3xl:flex-row @3xl:items-center @3xl:justify-between"
            )}
          >
            <div className="flex flex-col gap-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-72 max-w-full" />
              <Skeleton className="h-3 w-32" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-9 w-28 rounded-lg" />
              <Skeleton className="h-9 w-24 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <WorkspacePage>
      <WorkspaceHeadSkeleton />
      <QueueSkeleton />
    </WorkspacePage>
  );
}
