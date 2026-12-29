import { SkeletonCard } from "@/components/application/result/card";
import { HeroSkeleton } from "@/components/site/page-skeleton";

export default function LoadingResultPage() {
  return (
    <div className="@container mx-auto flex w-full max-w-(--max-app-width) flex-col px-4 pb-12 md:px-6">
      <HeroSkeleton search />
      <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <SkeletonCard key={`skeleton-${i.toString()}`} />
        ))}
      </div>
    </div>
  );
}
