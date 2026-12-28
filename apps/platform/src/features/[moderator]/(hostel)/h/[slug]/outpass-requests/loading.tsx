import { Skeleton } from "@/components/ui/skeleton";
import { OUTPASS_STATUS } from "~/constants/hostel.outpass";
import {
  CardSkeleton,
  HeaderBarSkeleton,
} from "../../../../dashboards/skeletons";

export function QueueSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <span className="sr-only">Loading requests</span>
      <div className="flex flex-wrap gap-2">
        {OUTPASS_STATUS.map((s) => (
          <Skeleton key={s} className="h-10 w-28 rounded-lg" />
        ))}
      </div>
      <CardSkeleton rows={4} />
    </div>
  );
}

export default function Loading() {
  return (
    <div className="@container flex flex-col gap-6">
      <HeaderBarSkeleton action />
      <QueueSkeleton />
    </div>
  );
}
