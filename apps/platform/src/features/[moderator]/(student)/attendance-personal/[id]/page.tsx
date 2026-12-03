import { HeaderBar } from "@/components/common/header-bar";
import { ButtonLink } from "@/components/utils/link";
import { ArrowLeft, ClipboardCheck } from "lucide-react";
import type { Metadata } from "~/lib/seo";
import { notFound } from "@tanstack/react-router";
import { getAttendanceRecordById } from "~/actions/student.record_personal";
import { ATTENDANCE_THRESHOLD } from "../standing";
import { SubjectDetail } from "./subject-detail";
import { useServerData } from "~/lib/query";

type Props = { params: { id: string; moderator: string } };

export const metadata: Metadata = {
  title: "Subject attendance",
  description: "Attendance history for one subject.",
};

export default function SubjectAttendancePage({ params }: Props) {
  const { id, moderator } = params;
  const record = useServerData(
    ["[id]/page/SubjectAttendancePage", params],
    () => getAttendanceRecordById(id)
  );
  if (!record) throw notFound();

  const basePath = `/${moderator}/attendance-personal`;
  const subjectName = record.subjectName.replaceAll("&amp;", "&");

  return (
    <div className="@container flex w-full flex-col gap-8">
      <HeaderBar
        Icon={ClipboardCheck}
        titleNode={subjectName}
        descriptionNode={
          <p>
            <span className="font-mono">{record.subjectCode}</span>. Minimum{" "}
            {ATTENDANCE_THRESHOLD}%, the platform default.
          </p>
        }
        actionNode={
          <ButtonLink href={basePath} variant="outline">
            <ArrowLeft aria-hidden="true" />
            All subjects
          </ButtonLink>
        }
      />
      <SubjectDetail subject={{ ...record, subjectName }} basePath={basePath} />
    </div>
  );
}
