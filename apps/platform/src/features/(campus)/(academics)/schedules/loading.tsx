import { TimetableCardSkeleton } from "@/components/application/schedule/card";
import { HeroSkeleton } from "@/components/site/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function LoadingTimetables() {
  return (
    <div className="@container mx-auto flex w-full max-w-(--max-app-width) flex-col px-4 pb-12 md:px-6">
      <HeroSkeleton search />
      <Skeleton className="h-7 w-40" />
      <div className="mt-3 grid grid-cols-1 gap-3 @md:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <TimetableCardSkeleton key={`skeleton-${i.toString()}`} />
        ))}
      </div>
    </div>
  );
}
