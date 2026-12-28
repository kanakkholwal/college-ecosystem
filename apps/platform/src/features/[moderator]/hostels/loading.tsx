import { HostelRowsSkeleton } from "@/components/application/hostel/hostel-card";
import { DataFrame } from "@/components/application/hostel/ui";
import { Skeleton } from "@/components/ui/skeleton";
import { HeaderBarSkeleton } from "../dashboards/skeletons";

export default function Loading() {
  return (
    <div className="@container flex flex-col gap-6" aria-busy="true">
      <HeaderBarSkeleton action />
      <DataFrame
        label="Loading hostels"
        toolbar={
          <>
            <Skeleton className="h-8 w-full max-w-xs rounded-md bg-muted" />
            <Skeleton className="h-8 w-56 rounded-full bg-muted" />
          </>
        }
      >
        <HostelRowsSkeleton />
      </DataFrame>
    </div>
  );
}
