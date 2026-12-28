import { Skeleton } from "@/components/ui/skeleton";
import { CardSkeleton } from "../../dashboards/skeletons";

export function OutpassListSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true">
      <div className="flex flex-col gap-4 rounded-2xl bg-card p-5 @2xl:flex-row @2xl:items-center @2xl:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-40 bg-muted" />
          <Skeleton className="h-4 w-56 bg-muted" />
        </div>
        <Skeleton className="h-9 w-40 rounded-lg bg-muted" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-40" />
        <CardSkeleton rows={4} />
      </div>
    </div>
  );
}

export function OutpassDetailSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-5" aria-busy="true">
      <div className="flex flex-col items-center gap-5 rounded-2xl bg-card p-6 @3xl:col-span-3">
        <Skeleton className="h-8 w-40 rounded-full bg-muted" />
        <div className="flex flex-col items-center gap-2">
          <Skeleton className="h-7 w-56 bg-muted" />
          <Skeleton className="h-5 w-32 bg-muted" />
        </div>
        <div className="grid w-full grid-cols-1 gap-3 @md:grid-cols-2">
          <Skeleton className="h-20 w-full rounded-xl bg-background dark:bg-popover" />
          <Skeleton className="h-20 w-full rounded-xl bg-background dark:bg-popover" />
        </div>
        <Skeleton className="h-40 w-full rounded-xl bg-background dark:bg-popover" />
      </div>
      <CardSkeleton className="@3xl:col-span-2" rows={4} />
    </div>
  );
}
