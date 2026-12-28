import { DashboardRoot } from "@/components/application/dashboard/primitives";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { FRAME, TILE } from "../_components/job-ui";
import { HeaderSkeleton } from "../loading";

export function ImporterSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className={cn(FRAME, "grid grid-cols-4 gap-1")}>
        {Array.from({ length: 4 }, (_, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
            key={i}
            className="flex items-center gap-3 rounded-xl px-4 py-3"
          >
            <Skeleton className="size-7 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className={FRAME}>
          <div
            className={cn(TILE, "flex flex-col items-center gap-3 px-6 py-14")}
          >
            <Skeleton className="size-12 rounded-xl" />
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-4 w-72 max-w-full" />
            <Skeleton className="mt-2 h-9 w-32 rounded-lg" />
          </div>
        </div>
        <div className={cn(FRAME, "flex flex-col gap-1")}>
          <Skeleton className="mx-4 mt-3 mb-2 h-5 w-40" />
          <div className={cn(TILE, "flex flex-col gap-3 p-4")}>
            {Array.from({ length: 5 }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
              <Skeleton key={i} className="h-4 w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ImportFreshersLoading() {
  return (
    <DashboardRoot>
      <span className="sr-only" role="status">
        Loading the importer
      </span>
      <HeaderSkeleton actions={1} />
      <ImporterSkeleton />
    </DashboardRoot>
  );
}
