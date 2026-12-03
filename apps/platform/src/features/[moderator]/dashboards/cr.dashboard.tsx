import {
  DashboardHeader,
  DashboardRoot,
  DashboardSection,
  EmptyNote,
  PanelSkeleton,
  SectionError,
} from "@/components/application/dashboard/primitives";
import { greeting, useViewer } from "@/components/application/dashboard/viewer";
import {
  KpiCard,
  KpiGrid,
  KpiGridSkeleton,
} from "@/components/application/stats-card";
import { RouterCard } from "@/components/common/router-card";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { ButtonLink } from "@/components/utils/link";
import { formatDistanceToNow } from "date-fns";
import { CalendarDays, CalendarPlus, DoorOpen, Megaphone } from "lucide-react";
import { Link } from "~/lib/router";
import { type CrTimetableSummary, getInfo } from "~/actions/dashboard.cr";
import { getDepartmentShort } from "~/constants/core.departments";
import { timetableEditHref } from "../(higher_roles)/schedules/paths";
import { useServerData } from "~/lib/query";

const PREVIEW = 6;

export default function CRDashboard({ role }: { role: string }) {
  const viewer = useViewer();

  return (
    <DashboardRoot>
      <DashboardHeader
        title={greeting(viewer?.name)}
        context="Keep your class's timetable, rooms and notices up to date."
        actions={
          <ButtonLink href={`/${role}/schedules/create`} variant="primary">
            <CalendarPlus aria-hidden="true" />
            New timetable
          </ButtonLink>
        }
      />

      <ErrorBoundaryWithSuspense
        loadingFallback={
          <div className="flex flex-col gap-10">
            <KpiGridSkeleton count={2} />
            <PanelSkeleton rows={3} />
          </div>
        }
        fallback={<SectionError what="Your class timetables" />}
      >
        <CrOverview role={role} />
      </ErrorBoundaryWithSuspense>

      <DashboardSection id="actions" title="Class tools">
        <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3">
          <RouterCard
            href={`/${role}/schedules/create`}
            title="Create timetable"
            description="Draft the weekly schedule for a section."
            Icon={CalendarPlus}
          />
          <RouterCard
            href={`/${role}/classroom`}
            title="Update room status"
            description="Mark a classroom as occupied or free."
            Icon={DoorOpen}
          />
          <RouterCard
            href="/announcements/create"
            title="Post an announcement"
            description="Share a notice with your batch."
            Icon={Megaphone}
          />
        </div>
      </DashboardSection>
    </DashboardRoot>
  );
}

function CrOverview({ role }: { role: string }) {
  const { studentInfo, timetables, stats } = useServerData(
    ["dashboards/cr.dashboard/CrOverview", role],
    () => getInfo()
  );
  const dept = studentInfo
    ? getDepartmentShort(studentInfo.departmentCode) ||
      studentInfo.departmentCode.toUpperCase()
    : null;

  return (
    <>
      <KpiGrid className="@4xl:grid-cols-2">
        <KpiCard
          label="Timetables"
          value={stats.totalSchedules}
          hint={
            dept
              ? `${dept}, year ${studentInfo?.currentYear}`
              : "Class not found"
          }
          href={`/${role}/schedules`}
        />
        <KpiCard
          label="Last updated"
          value={
            stats.lastUpdated
              ? formatDistanceToNow(new Date(stats.lastUpdated), {
                  addSuffix: true,
                })
              : null
          }
          hint="Most recent timetable edit"
        />
      </KpiGrid>

      <DashboardSection
        id="timetables"
        title="Your class timetables"
        description={
          studentInfo
            ? `Every timetable for ${dept}, year ${studentInfo.currentYear}.`
            : undefined
        }
        viewAll={
          timetables.length > PREVIEW
            ? {
                href: `/${role}/schedules`,
                label: `View all ${timetables.length}`,
              }
            : undefined
        }
      >
        {!studentInfo ? (
          <EmptyNote
            icon={<CalendarDays />}
            title="We couldn't find your class"
            description="Your academic record isn't on the platform yet, so we can't tell which timetables are yours."
          />
        ) : timetables.length === 0 ? (
          <EmptyNote
            icon={<CalendarDays />}
            title="No timetables yet"
            description="Create the timetable for your section so classmates can see it."
            action={
              <ButtonLink
                href={`/${role}/schedules/create`}
                variant="primary"
                size="sm"
              >
                Create timetable
              </ButtonLink>
            }
          />
        ) : (
          <ul className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
            {timetables.slice(0, PREVIEW).map((t) => (
              <li key={t._id}>
                <TimetableCard timetable={t} role={role} />
              </li>
            ))}
          </ul>
        )}
      </DashboardSection>
    </>
  );
}

function TimetableCard({
  timetable,
  role,
}: {
  timetable: CrTimetableSummary;
  role: string;
}) {
  const path = `${timetable.department_code}/${timetable.year}/${timetable.semester}`;
  return (
    <article className="flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-5 dark:bg-background">
      <div className="min-w-0">
        <h3 className="truncate text-body-lg font-medium text-foreground">
          {timetable.sectionName || "Untitled section"}
        </h3>
        <p className="text-body text-muted-foreground">
          Semester {timetable.semester}, year {timetable.year}
        </p>
      </div>
      <p className="text-caption text-muted-foreground">
        Updated{" "}
        {formatDistanceToNow(new Date(timetable.updatedAt), {
          addSuffix: true,
        })}
      </p>
      <div className="mt-auto flex items-center gap-2">
        <ButtonLink
          href={timetableEditHref(role, timetable)}
          variant="outline"
          size="sm"
        >
          Edit
        </ButtonLink>
        <Link
          href={`/schedules/${path}`}
          className="inline-flex h-9 items-center rounded-md px-2 text-body font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          View
        </Link>
      </div>
    </article>
  );
}
