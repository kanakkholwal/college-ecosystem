import { DashboardRoot } from "@/components/application/dashboard/primitives";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { FRAME, TILE } from "../_components/job-ui";
import { HeaderSkeleton } from "../loading";

export function ScrapeConsoleSkeleton() {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-6">
        <div className={cn(FRAME, "grid grid-cols-3 gap-1")}>
          {Array.from({ length: 3 }, (_, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
              key={i}
              className="flex items-center gap-3 rounded-xl px-4 py-3"
            >
              <Skeleton className="size-7 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex flex-col gap-3">
            <Skeleton className="mb-3 h-6 w-72 max-w-full" />
            <div className={cn(FRAME, "flex flex-col gap-1")}>
              {Array.from({ length: 6 }, (_, i) => (
                <div
                  // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
                  key={i}
                  className="flex items-start gap-3 rounded-xl px-4 py-3"
                >
                  <Skeleton className="mt-1 size-4 shrink-0 rounded-full" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-full max-w-md" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <div className={cn(FRAME, "flex flex-col gap-1")}>
              <Skeleton className="mx-4 mt-3 mb-2 h-5 w-36" />
              <div className={cn(TILE, "flex flex-col gap-3 p-4")}>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
              </div>
              <Skeleton className="mx-4 my-3 h-12" />
            </div>
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        </div>
      </div>
      <div className={cn(FRAME, "flex flex-col gap-1")}>
        <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2">
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="h-8 w-28 rounded-md" />
        </div>
        <div className={cn(TILE, "divide-y divide-border")}>
          {Array.from({ length: 4 }, (_, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
              key={i}
              className="flex items-center gap-4 px-4 py-3"
            >
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="size-8 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ScrapeResultsLoading() {
  return (
    <DashboardRoot>
      <span className="sr-only" role="status">
        Loading the scraper
      </span>
      <HeaderSkeleton actions={1} />
      <ScrapeConsoleSkeleton />
    </DashboardRoot>
  );
}
