import {
  HeaderBarSkeleton,
  StatTilesSkeleton,
  TableSkeleton,
  ToolbarSkeleton,
} from "../../../../dashboards/skeletons";

export function RoomsSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <span className="sr-only">Loading rooms</span>
      <StatTilesSkeleton />
      <ToolbarSkeleton filters={2} />
      <TableSkeleton rows={8} cols={5} />
    </div>
  );
}

export default function Loading() {
  return (
    <div className="@container flex flex-col gap-6">
      <HeaderBarSkeleton action />
      <RoomsSkeleton />
    </div>
  );
}
