import { HostelGridSkeleton } from "@/components/application/hostel/hostel-card";
import { Skeleton } from "@/components/ui/skeleton";
import { HeaderBarSkeleton } from "../dashboards/skeletons";

export default function Loading() {
  return (
    <div className="@container flex flex-col gap-6" aria-busy="true">
      <HeaderBarSkeleton action />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-20" />
        <HostelGridSkeleton />
      </div>
    </div>
  );
}
