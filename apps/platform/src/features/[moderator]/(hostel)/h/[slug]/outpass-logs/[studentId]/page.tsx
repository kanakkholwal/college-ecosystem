import { ArrowLeft, History, MapPin } from "lucide-react";
import { notFound } from "@tanstack/react-router";
import { DashboardSection } from "@/components/application/dashboard/primitives";
import { OverviewColumns } from "@/components/application/hostel/hostel-overview";
import {
  FactList,
  FRAME,
  FrameState,
  OUTPASS_STATUS_META,
  OutpassStatusTag,
  REASON_LABEL,
  shortDateTime,
  TILE,
} from "@/components/application/hostel/ui";
import {
  WorkspaceHead,
  WorkspacePage,
} from "@/components/application/hostel/workspace";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { getOutPassByIdForHosteler } from "~/actions/hostel.outpass";
import { useServerData } from "~/lib/query";

export default function StudentOutpassHistoryPage({
  params,
}: {
  params: { moderator: string; slug: string; studentId: string };
}) {
  const { moderator, slug, studentId } = params;
  const res = useServerData(["hostel-student-outpasses", slug, studentId], () =>
    getOutPassByIdForHosteler(studentId, slug)
  );
  if (!res.ok) throw notFound();

  const { student, outpasses } = res.data;
  const lateCount = outpasses.filter(
    (p) =>
      p.actualInTime && new Date(p.actualInTime) > new Date(p.expectedInTime)
  ).length;
  const rejected = outpasses.filter((p) => p.status === "rejected").length;
  const outNow = outpasses.some((p) => p.status === "in_use");

  return (
    <WorkspacePage>
      <WorkspaceHead
        title={student.name}
        description={
          <span>
            <span className="font-mono">{student.rollNumber}</span>, room{" "}
            {student.roomNumber}
          </span>
        }
        actions={
          <ButtonLink
            href={`/${moderator}/h/${slug}/outpass-logs`}
            variant="outline"
          >
            <ArrowLeft aria-hidden="true" />
            All logs
          </ButtonLink>
        }
      />

      <OverviewColumns
        sideLabel="Resident"
        main={
          <DashboardSection
            id="history"
            title="Outpass history"
            description="Newest first."
          >
            {outpasses.length === 0 ? (
              <div className={FRAME}>
                <FrameState
                  icon={<History />}
                  title="No outpasses yet"
                  description="This resident hasn't requested an outpass."
                />
              </div>
            ) : (
              <ol
                aria-label={`Outpass history for ${student.name}`}
                className={cn(FRAME, "flex flex-col gap-1")}
              >
                {outpasses.map((pass) => {
                  const meta =
                    OUTPASS_STATUS_META[pass.status] ??
                    OUTPASS_STATUS_META.pending;
                  const late =
                    !!pass.actualInTime &&
                    new Date(pass.actualInTime) > new Date(pass.expectedInTime);
                  return (
                    <li
                      key={pass._id}
                      className={cn(TILE, "flex gap-3 px-4 py-3")}
                    >
                      <span
                        className={cn(
                          "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-card",
                          meta.tone
                        )}
                        aria-hidden="true"
                      >
                        <meta.Icon className="size-4" />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="text-body font-medium text-foreground">
                            {REASON_LABEL[pass.reason] ?? pass.reason}
                          </span>
                          <OutpassStatusTag status={pass.status} />
                          <span className="text-caption tabular-nums text-muted-foreground">
                            Requested{" "}
                            {pass.createdAt
                              ? shortDateTime(pass.createdAt)
                              : "at an unknown time"}
                          </span>
                        </div>
                        <p className="flex min-w-0 items-center gap-1.5 text-body text-muted-foreground">
                          <MapPin
                            className="size-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate" title={pass.address}>
                            {pass.address}
                          </span>
                        </p>
                        <dl className="grid grid-cols-2 gap-3 text-body tabular-nums @xl:max-w-md">
                          <div>
                            <dt className="text-caption text-muted-foreground">
                              {pass.actualOutTime ? "Exited" : "Planned exit"}
                            </dt>
                            <dd className="text-foreground">
                              {shortDateTime(
                                pass.actualOutTime ?? pass.expectedOutTime
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt
                              className={cn(
                                "text-caption",
                                late
                                  ? "font-medium text-destructive"
                                  : "text-muted-foreground"
                              )}
                            >
                              {pass.actualInTime
                                ? late
                                  ? "Returned late"
                                  : "Returned on time"
                                : "Due back"}
                            </dt>
                            <dd className="text-foreground">
                              {shortDateTime(
                                pass.actualInTime ?? pass.expectedInTime
                              )}
                            </dd>
                          </div>
                        </dl>
                        {pass.status === "rejected" && pass.rejectionReason && (
                          <p className="rounded-lg bg-destructive/5 px-3 py-2 text-body text-foreground dark:bg-destructive/10">
                            <span className="font-medium">Reason: </span>
                            {pass.rejectionReason}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </DashboardSection>
        }
        side={
          <DashboardSection id="resident" title="Resident">
            <FactList
              label="Resident facts"
              items={[
                {
                  label: "Roll number",
                  value: (
                    <span className="font-mono">{student.rollNumber}</span>
                  ),
                },
                { label: "Room", value: student.roomNumber },
                { label: "Right now", value: outNow ? "Out" : "In hostel" },
                { label: "Outpasses", value: outpasses.length },
                {
                  label: "Returned late",
                  value: (
                    <span className={cn(lateCount > 0 && "text-destructive")}>
                      {lateCount}
                    </span>
                  ),
                },
                { label: "Rejected", value: rejected },
              ]}
            />
          </DashboardSection>
        }
      />
    </WorkspacePage>
  );
}
