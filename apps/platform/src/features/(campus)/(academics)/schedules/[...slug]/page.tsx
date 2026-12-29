import TimeTableViewer from "@/components/custom/time-table/viewer";
import { PreviousPageLink } from "@/components/utils/link";
import { notFound } from "@tanstack/react-router";
import { getTimeTable } from "~/actions/common.time-table";
import { useServerData } from "~/lib/query";
import { type Props, parseSlug } from "./page.meta";
export default function TimetablePage({ params }: Props) {
  const parsed = parseSlug(params.slug);
  if (!parsed) throw notFound();

  const timetableData = useServerData(
    ["[...slug]/page/TimetablePage", params],
    () => getTimeTable(parsed.department_code, parsed.year, parsed.semester)
  );
  if (!timetableData) throw notFound();

  return (
    <div className="mx-auto flex w-full max-w-(--max-app-width) flex-col px-4 pt-6 pb-16 md:px-6">
      <PreviousPageLink
        size="sm"
        variant="ghost"
        className="mb-6 w-fit text-muted-foreground"
      />
      <TimeTableViewer timetableData={timetableData} />
    </div>
  );
}
