import { HeaderBarSkeleton } from "../../../dashboards/skeletons";
import { OutpassDetailSkeleton } from "../skeletons";

export default function Loading() {
  return (
    <div className="@container flex w-full flex-col gap-8">
      <HeaderBarSkeleton action />
      <OutpassDetailSkeleton />
    </div>
  );
}
