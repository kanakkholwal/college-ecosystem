import { HostelOverviewSkeleton } from "@/components/application/hostel/hostel-overview";
import { HostelWorkspaceHeaderSkeleton } from "@/components/application/hostel/workspace";

export default function Loading() {
  return (
    <div className="@container flex flex-col gap-10" aria-busy="true">
      <HostelWorkspaceHeaderSkeleton nav={false} />
      <HostelOverviewSkeleton />
    </div>
  );
}
