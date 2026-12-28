import { SectionError } from "@/components/application/dashboard/primitives";
import { HeaderBar } from "@/components/common/header-bar";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { ClipboardCheck } from "lucide-react";
import { getAttendanceSubjects } from "~/actions/student.record_personal";
import { AddSubjectButton } from "./add-subject";
import { AttendanceBoard } from "./attendance-board";
import { BoardSkeleton } from "./loading";
import { ATTENDANCE_THRESHOLD } from "./standing";
import { useServerData } from "~/lib/query";
type Props = { params: { moderator: string } };

export default function PersonalAttendancePage({ params }: Props) {
  const { moderator } = params;

  return (
    <div className="@container flex w-full flex-col gap-8">
      <HeaderBar
        Icon={ClipboardCheck}
        titleNode="Attendance"
        descriptionNode={`Your own record of every class. The minimum is set to ${ATTENDANCE_THRESHOLD}% because the platform has no department rule on file; check your department's rule if it differs.`}
        actionNode={<AddSubjectButton />}
      />
      <ErrorBoundaryWithSuspense
        loadingFallback={<BoardSkeleton />}
        fallback={<SectionError what="Your attendance" />}
      >
        <Board basePath={`/${moderator}/attendance-personal`} />
      </ErrorBoundaryWithSuspense>
    </div>
  );
}

function Board({ basePath }: { basePath: string }) {
  const subjects = useServerData(
    ["attendance-personal/page/Board", basePath],
    () => getAttendanceSubjects()
  );
  return (
    <AttendanceBoard
      basePath={basePath}
      subjects={subjects.map((s) => ({
        ...s,
        subjectName: s.subjectName.replaceAll("&amp;", "&"),
      }))}
    />
  );
}
