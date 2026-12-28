import { HeaderBarSkeleton } from "../../../dashboards/skeletons";
import { CourseEditorSkeleton } from "../[courseCode]/loading";

export default function Loading() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <HeaderBarSkeleton action />
      <CourseEditorSkeleton />
    </div>
  );
}
