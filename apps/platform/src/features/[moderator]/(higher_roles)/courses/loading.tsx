import { Skeleton } from "@/components/ui/skeleton";
import { HeaderBarSkeleton } from "../../dashboards/skeletons";

const IN_CARD = "bg-muted";

export function CourseListSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <div className="flex items-baseline justify-between">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @4xl:grid-cols-3">
        {["a", "b", "c", "d", "e", "f"].map((key) => (
          <div
            key={key}
            className="flex flex-col gap-5 rounded-2xl bg-card p-5"
          >
            <Skeleton className={`h-5 w-32 ${IN_CARD}`} />
            <div className="space-y-2">
              <Skeleton className={`h-5 w-full ${IN_CARD}`} />
              <Skeleton className={`h-5 w-2/3 ${IN_CARD}`} />
            </div>
            <div className="flex justify-between border-t border-border pt-4">
              <Skeleton className={`h-3 w-28 ${IN_CARD}`} />
              <Skeleton className={`h-3 w-20 ${IN_CARD}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div className="@container flex flex-col gap-8">
      <HeaderBarSkeleton action />
      <Skeleton className="h-14 w-full rounded-2xl" />
      <CourseListSkeleton />
    </div>
  );
}
