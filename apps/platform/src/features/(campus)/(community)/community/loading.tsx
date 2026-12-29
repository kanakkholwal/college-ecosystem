import { PostCardSkeleton } from "@/components/application/community/post-card";
import { HeroSkeleton } from "@/components/site/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <>
      <HeroSkeleton actions />
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-10 w-52 rounded-lg" />
          </div>
          {Array.from({ length: 3 }, (_, i) => (
            <PostCardSkeleton key={`loading-post-${i.toString()}`} />
          ))}
        </div>
        <div className="hidden flex-col gap-3 lg:flex">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
      </div>
    </>
  );
}
