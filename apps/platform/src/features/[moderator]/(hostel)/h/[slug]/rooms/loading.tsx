import { KpiGridSkeleton } from "@/components/application/stats-card";
import {
  DataFrame,
  FrameRowsSkeleton,
} from "@/components/application/hostel/ui";
import { ListPageSkeleton } from "@/components/application/hostel/workspace";
import { Skeleton } from "@/components/ui/skeleton";

export function RoomsBodySkeleton() {
  return (
    <>
      <KpiGridSkeleton />
      <DataFrame
        label="Loading rooms"
        toolbar={
          <>
            <Skeleton className="h-8 w-full max-w-xs rounded-md bg-muted" />
            <Skeleton className="h-8 w-56 rounded-full bg-muted" />
          </>
        }
      >
        <FrameRowsSkeleton rows={8} />
      </DataFrame>
    </>
  );
}

export default function Loading() {
  return (
    <ListPageSkeleton filters={2}>
      <KpiGridSkeleton />
    </ListPageSkeleton>
  );
}
