import { KpiGridSkeleton } from "@/components/application/stats-card";
import { Skeleton } from "@/components/ui/skeleton";
import { HeaderBarSkeleton } from "../../dashboards/skeletons";

export function BoardSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true">
      <KpiGridSkeleton count={3} />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-32" />
        <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @5xl:grid-cols-3">
          {["a", "b", "c"].map((k) => (
            <div
              key={k}
              className="flex flex-col gap-4 rounded-2xl bg-card p-5"
            >
              <Skeleton className="h-5 w-40 bg-muted" />
              <Skeleton className="h-9 w-24 bg-muted" />
              <Skeleton className="h-2 w-full bg-muted" />
              <Skeleton className="h-4 w-56 bg-muted" />
              <div className="grid grid-cols-2 gap-2">
                <Skeleton className="h-10 rounded-lg bg-muted" />
                <Skeleton className="h-10 rounded-lg bg-muted" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div className="@container flex w-full flex-col gap-8">
      <HeaderBarSkeleton action />
      <BoardSkeleton />
    </div>
  );
}
