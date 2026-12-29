import { PollCardSkeleton } from "@/components/application/poll/poll-card";
import { HeroSkeleton } from "@/components/site/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <>
      <HeroSkeleton actions />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-10 w-60 rounded-lg" />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <PollCardSkeleton key={`loading-poll-${i.toString()}`} />
        ))}
      </div>
    </>
  );
}
