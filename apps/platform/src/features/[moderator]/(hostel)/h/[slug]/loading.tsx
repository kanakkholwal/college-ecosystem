import { KpiGridSkeleton } from "@/components/application/stats-card";
import {
  CardSkeleton,
  HeaderBarSkeleton,
  LinkCardsSkeleton,
  SectionSkeleton,
} from "../../../dashboards/skeletons";

/** Shaped like HostelOverview, the hostel's landing page. */
export default function Loading() {
  return (
    <div className="@container flex flex-col gap-10" aria-busy="true">
      <HeaderBarSkeleton action />
      <KpiGridSkeleton />
      <SectionSkeleton>
        <LinkCardsSkeleton count={6} />
      </SectionSkeleton>
      <SectionSkeleton>
        <CardSkeleton rows={2} />
      </SectionSkeleton>
    </div>
  );
}
