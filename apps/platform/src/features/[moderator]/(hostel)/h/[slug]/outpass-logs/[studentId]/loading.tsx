import {
  HeaderBarSkeleton,
  TableSkeleton,
} from "../../../../../dashboards/skeletons";

export default function Loading() {
  return (
    <div className="@container flex flex-col gap-6" aria-busy="true">
      <HeaderBarSkeleton action />
      <TableSkeleton rows={6} cols={5} />
    </div>
  );
}
