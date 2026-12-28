import { Skeleton } from "@/components/ui/skeleton";
import {
  HeaderBarSkeleton,
  StatTilesSkeleton,
} from "../../dashboards/skeletons";

export function AllotmentSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="grid grid-cols-1 gap-1 rounded-2xl bg-card p-1 @2xl:grid-cols-3">
        {["open", "slot", "pick"].map((k) => (
          <div
            key={k}
            className="flex items-start gap-3 rounded-xl bg-background p-4 dark:bg-popover"
          >
            <Skeleton className="size-5 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3.5 w-40 max-w-full" />
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <StatTilesSkeleton
          count={8}
          className="grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-4"
        />
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div className="@container flex flex-col gap-6">
      <HeaderBarSkeleton />
      <AllotmentSkeleton />
    </div>
  );
}
