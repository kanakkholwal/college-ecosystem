import { HostelWorkspaceHeaderSkeleton } from "@/components/application/hostel/workspace";
import { useLocation } from "@tanstack/react-router";
import AllotmentLoading from "./allotment/loading";
import OverviewLoading from "./loading";
import StudentLogLoading from "./outpass-logs/[studentId]/loading";
import LogsLoading from "./outpass-logs/loading";
import RequestsLoading from "./outpass-requests/loading";
import RoomsLoading from "./rooms/loading";
import StudentsLoading from "./students/loading";

// The sub-page that is loading decides the body, so a deep link sees its own shape.
function bodyFor(pathname: string) {
  const section = pathname.split("/h/")[1]?.split("/").slice(1) ?? [];
  switch (section[0]) {
    case "outpass-requests":
      return <RequestsLoading />;
    case "outpass-logs":
      return section[1] ? <StudentLogLoading /> : <LogsLoading />;
    case "students":
      return <StudentsLoading />;
    case "rooms":
      return <RoomsLoading />;
    case "allotment":
      return <AllotmentLoading />;
    case "allotment-by-excel":
      return null;
    default:
      return <OverviewLoading />;
  }
}

/** Shown while hostel access is checked, before any hostel sub-page renders. */
export default function Loading() {
  const { pathname } = useLocation();
  return (
    <div className="@container flex flex-col gap-8" aria-busy="true">
      <HostelWorkspaceHeaderSkeleton />
      {bodyFor(pathname)}
    </div>
  );
}
