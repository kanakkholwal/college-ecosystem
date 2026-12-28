import { HeaderBar } from "@/components/common/header-bar";
import { TimeTableEditor } from "@/components/custom/time-table";
import TimeTableViewer from "@/components/custom/time-table/viewer";
import { ButtonLink } from "@/components/utils/link";
import { ArrowLeft, ArrowUpRight, CalendarDays } from "lucide-react";
import { notFound } from "@tanstack/react-router";
import { Suspense } from "react";
import { getAllTimeTables, getTimeTable } from "~/actions/common.time-table";
import { getSessionFn } from "~/lib/session";
import { getDepartmentName } from "~/constants/core.departments";
import { canManageTimetables } from "../../access";
import { useServerData } from "~/lib/query";
import LoadingTimetableEditor from "./loading";
import { type Props, parseSlug } from "./page.meta";

export default function EditTimetablePage({ params }: Props) {
  return (
    <Suspense fallback={<LoadingTimetableEditor />}>
      <EditTimetable params={params} />
    </Suspense>
  );
}

function EditTimetable({ params }: Props) {
  const { moderator, slug } = params;
  const parsed = parseSlug(slug);
  if (!parsed) throw notFound();

  const [timetable, all, session] = useServerData(
    ["[...slug]/page/EditTimetablePage", params],
    () =>
      Promise.all([
        getTimeTable(
          parsed.department_code,
          parsed.year,
          parsed.semester,
          parsed.sectionName
        ),
        getAllTimeTables().catch(() => []),
        getSessionFn(),
      ])
  );
  if (!timetable) throw notFound();

  const canManage = canManageTimetables(session?.user);
  // The public route has no section segment, so link it only when this is the semester's one section.
  const onlySection =
    all.filter(
      (t) =>
        t.department_code === timetable.department_code &&
        t.year === timetable.year &&
        t.semester === timetable.semester
    ).length <= 1;
  const department = getDepartmentName(timetable.department_code);

  return (
    <div className="flex flex-col gap-8">
      <HeaderBar
        Icon={CalendarDays}
        titleNode={timetable.sectionName || "Untitled section"}
        descriptionNode={`${department === "other" ? "No department" : department}, year ${timetable.year}, semester ${timetable.semester}. ${
          canManage
            ? "Edit slots in Week and section details in Details, then save."
            : "Read only. Only admins, faculty and CRs can edit timetables."
        }`}
        actionNode={
          <>
            <ButtonLink href={`/${moderator}/schedules`} variant="ghost">
              <ArrowLeft />
              All timetables
            </ButtonLink>
            {onlySection && (
              <ButtonLink
                href={`/schedules/${timetable.department_code}/${timetable.year}/${timetable.semester}`}
                variant="outline"
                prefetch={false}
                target="_blank"
              >
                Public page
                <ArrowUpRight />
              </ButtonLink>
            )}
          </>
        }
      />
      {canManage ? (
        <TimeTableEditor
          key={timetable._id}
          timetableData={timetable}
          mode="edit"
        />
      ) : (
        <TimeTableViewer timetableData={timetable} />
      )}
    </div>
  );
}
