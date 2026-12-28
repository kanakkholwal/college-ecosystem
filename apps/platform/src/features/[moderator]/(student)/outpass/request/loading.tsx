import { FormSkeleton, HeaderBarSkeleton } from "../../../dashboards/skeletons";

export default function Loading() {
  return (
    <div className="@container flex w-full flex-col gap-8" aria-busy="true">
      <HeaderBarSkeleton action />
      <div className="mx-auto w-full max-w-2xl">
        <FormSkeleton sections={2} fields={2} />
      </div>
    </div>
  );
}
