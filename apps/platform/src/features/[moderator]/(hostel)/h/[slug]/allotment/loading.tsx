import { Skeleton } from "@/components/ui/skeleton";
import {
  HeaderBarSkeleton,
  SectionSkeleton,
  StatTilesSkeleton,
  TableSkeleton,
} from "../../../../dashboards/skeletons";

export function AllotmentBodySkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true">
      <div className="flex flex-col gap-5 rounded-2xl bg-card p-5">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-44 bg-muted" />
          <Skeleton className="h-4 w-80 max-w-full bg-muted" />
        </div>
        <Skeleton className="h-9 w-40 rounded-lg bg-muted" />
      </div>
      <StatTilesSkeleton />
      <SectionSkeleton description>
        <TableSkeleton rows={4} cols={5} />
      </SectionSkeleton>
    </div>
  );
}

export default function Loading() {
  return (
    <div className="@container flex flex-col gap-10">
      <HeaderBarSkeleton action />
      <AllotmentBodySkeleton />
    </div>
  );
}
