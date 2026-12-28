import { Skeleton } from "@/components/ui/skeleton";
import { FormSkeleton, HeaderBarSkeleton } from "../../../dashboards/skeletons";

export function CourseEditorSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <div className="hidden flex-col gap-0.5 lg:flex">
        {["basics", "credits", "outcomes", "units", "refs"].map((key) => (
          <Skeleton key={key} className="h-8 w-full rounded-lg" />
        ))}
      </div>
      <FormSkeleton sections={3} fields={2} />
    </div>
  );
}

export default function Loading() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <HeaderBarSkeleton action />
      <CourseEditorSkeleton />
    </div>
  );
}
