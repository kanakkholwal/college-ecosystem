import {
  HeaderBarSkeleton,
  TableSkeleton,
} from "../../../dashboards/skeletons";

/** Shown while hostel access is checked, before any hostel sub-page renders. */
export default function Loading() {
  return (
    <div className="@container flex flex-col gap-6" aria-busy="true">
      <HeaderBarSkeleton action />
      <TableSkeleton rows={6} />
    </div>
  );
}
