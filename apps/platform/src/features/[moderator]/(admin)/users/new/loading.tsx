import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { DashboardHeaderSkeleton } from "~/features/[moderator]/dashboards/skeletons";
import { FieldsSkeleton } from "../[id]/loading";
import { FRAME, TILE } from "../shared";

export default function NewUserLoading() {
  return (
    <div className="@container flex w-full flex-col gap-8" aria-busy="true">
      <span className="sr-only">Loading</span>
      <DashboardHeaderSkeleton />
      <div className="grid grid-cols-1 items-start gap-10 @5xl:grid-cols-[minmax(0,1fr)_20rem] @5xl:gap-8">
        <div className="flex min-w-0 flex-col gap-8">
          <FieldsSkeleton fields={4} />
          <FieldsSkeleton fields={2} />
        </div>
        <div className={cn(FRAME, "flex flex-col gap-1")}>
          <div className="flex min-h-11 items-center px-4 py-1">
            <Skeleton className="h-5 w-36" />
          </div>
          {Array.from({ length: 3 }, (_, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
              key={i}
              className={cn(TILE, "flex items-start gap-3 p-3")}
            >
              <Skeleton className="size-8 rounded-lg" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-48" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
