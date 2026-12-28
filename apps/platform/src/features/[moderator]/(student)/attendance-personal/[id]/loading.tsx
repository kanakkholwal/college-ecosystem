import { CardSkeleton, HeaderBarSkeleton } from "../../../dashboards/skeletons";

export default function Loading() {
  return (
    <div className="@container flex w-full flex-col gap-8" aria-busy="true">
      <HeaderBarSkeleton action />
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-5">
          <CardSkeleton className="@3xl:col-span-2" rows={3} />
          <CardSkeleton className="@3xl:col-span-3" rows={4} />
        </div>
        <CardSkeleton rows={5} />
      </div>
    </div>
  );
}
