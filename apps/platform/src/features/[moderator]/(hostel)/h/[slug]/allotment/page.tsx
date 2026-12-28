import { BedDouble, CalendarClock, TriangleAlert } from "lucide-react";
import { notFound } from "@tanstack/react-router";
import { Suspense } from "react";
import { DashboardSection } from "@/components/application/dashboard/primitives";
import { KpiCard, KpiGrid } from "@/components/application/stats-card";
import {
  campusFormat,
  FRAME,
  FrameState,
  MobileRow,
  MobileRows,
  Notice,
  Pill,
  TableFrame,
  Td,
  Th,
  TILE,
} from "@/components/application/hostel/ui";
import {
  WorkspaceHead,
  WorkspacePage,
} from "@/components/application/hostel/workspace";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import {
  getAllotmentProcess,
  getHostelRooms,
  getUpcomingSlots,
  type SlotSummary,
} from "~/actions/hostel.allotment-process";
import { ALLOTMENT_STATUS_COPY as STATUS_COPY } from "~/constants/hostel.allotment-process";
import { checkHostelManagerFn } from "~/lib/hostel-access.fn";
import { useServerData } from "~/lib/query";
import { ProcessControl, SlotActions } from "./client";
import { AllotmentBodySkeleton } from "./loading";

const slotTime = (iso: string) =>
  campusFormat(iso, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

const STATE_TONE = {
  Running: "text-primary",
  Upcoming: "text-muted-foreground",
  "Started earlier": "text-muted-foreground",
} as const;

function slotState(slot: SlotSummary, now: number) {
  const start = new Date(slot.startingTime).getTime();
  const end = new Date(slot.endingTime).getTime();
  return now < start ? "Upcoming" : now <= end ? "Running" : "Started earlier";
}

export default function AllotmentPage({
  params,
}: {
  params: { moderator: string; slug: string };
}) {
  const { moderator, slug } = params;
  const access = useServerData(["hostel-manager", slug], () =>
    checkHostelManagerFn({ data: slug })
  );
  if (!access.ok) throw notFound();
  const hostelId = access.hostel._id.toString();

  return (
    <WorkspacePage>
      <WorkspaceHead
        title="Room selection"
        description="Residents pick rooms in CGPI order during their slot. Control when selection is open."
        actions={
          <ButtonLink href={`/${moderator}/h/${slug}/rooms`} variant="outline">
            <BedDouble aria-hidden="true" />
            Manage rooms
          </ButtonLink>
        }
      />
      <Suspense fallback={<AllotmentBodySkeleton />}>
        <AllotmentBody hostelId={hostelId} />
      </Suspense>
    </WorkspacePage>
  );
}

function AllotmentBody({ hostelId }: { hostelId: string }) {
  const [processRes, slotsRes, roomsRes] = useServerData(
    ["hostel-allotment", hostelId],
    () =>
      Promise.all([
        getAllotmentProcess(hostelId),
        getUpcomingSlots(hostelId),
        getHostelRooms(hostelId),
      ])
  );
  if (!processRes.ok || !slotsRes.ok || !roomsRes.ok) {
    return (
      <div className={FRAME}>
        <FrameState
          tone="error"
          icon={<TriangleAlert />}
          title="Room selection couldn't load"
          description="Refresh the page to try again."
        />
      </div>
    );
  }
  const process = processRes.data;
  const slots = slotsRes.data;
  const rooms = roomsRes.data;
  const beds = rooms.reduce((a, r) => a + r.capacity, 0);
  const taken = rooms.reduce((a, r) => a + r.occupied_seats, 0);
  const inSlots = slots.reduce((a, s) => a + s.students, 0);
  const now = Date.now();
  const copy = STATUS_COPY[process.status];

  return (
    <>
      <section aria-labelledby="process-heading" className={FRAME}>
        <div className={cn(TILE, "flex flex-col gap-5 p-5")}>
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="process-heading"
                className="text-body-lg font-medium text-foreground"
              >
                Selection is
              </h3>
              <Pill
                tone={
                  process.status === "open" ? "text-success" : "text-foreground"
                }
              >
                {copy.label}
              </Pill>
            </div>
            <p className="text-body text-muted-foreground">{copy.effect}</p>
          </div>
          {process.notice && (
            <Notice tone="destructive" Icon={TriangleAlert}>
              {process.notice}
            </Notice>
          )}
          <ProcessControl hostelId={hostelId} current={process.status} />
        </div>
      </section>

      <KpiGrid label="Selection totals">
        <KpiCard label="Rooms" value={rooms.length} />
        <KpiCard
          label="Free beds"
          value={Math.max(0, beds - taken)}
          hint={`${taken.toLocaleString("en-IN")} of ${beds.toLocaleString("en-IN")} taken`}
        />
        <KpiCard label="Slots" value={slots.length} />
        <KpiCard label="Residents in slots" value={inSlots} />
      </KpiGrid>

      <DashboardSection
        id="slots"
        title="Selection slots"
        description="Each slot opens selection for a group of residents; earlier slots go to higher CGPI."
        action={
          <SlotActions
            hostelId={hostelId}
            hasSlots={slots.length > 0}
            processOpen={process.status === "open"}
          />
        }
      >
        <div className={cn(FRAME, "@container flex flex-col gap-1")}>
          {slots.length === 0 ? (
            <FrameState
              icon={<CalendarClock />}
              title="No slots yet"
              description={
                rooms.length === 0
                  ? "Import rooms first, then generate slots from the resident list."
                  : "Without slots, every resident can pick as soon as selection opens."
              }
            />
          ) : (
            <>
              <TableFrame
                caption="Selection slots"
                variant="tile"
                className="hidden @2xl:block"
              >
                <thead>
                  <tr>
                    <Th className="w-16">Slot</Th>
                    <Th>Starts</Th>
                    <Th>Ends</Th>
                    <Th>Residents</Th>
                    <Th>State</Th>
                  </tr>
                </thead>
                <tbody>
                  {slots.map((slot, i) => {
                    const state = slotState(slot, now);
                    return (
                      <tr key={slot._id} className="group/row">
                        <Td className="tabular-nums">{i + 1}</Td>
                        <Td className="whitespace-nowrap tabular-nums">
                          {slotTime(slot.startingTime)}
                        </Td>
                        <Td className="whitespace-nowrap tabular-nums">
                          {slotTime(slot.endingTime)}
                        </Td>
                        <Td className="tabular-nums">{slot.students}</Td>
                        <Td>
                          <Pill tone={STATE_TONE[state]}>{state}</Pill>
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </TableFrame>
              <MobileRows label="Selection slots">
                {slots.map((slot, i) => {
                  const state = slotState(slot, now);
                  return (
                    <MobileRow key={slot._id}>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-body font-medium text-foreground">
                          Slot {i + 1}
                        </span>
                        <Pill tone={STATE_TONE[state]}>{state}</Pill>
                      </div>
                      <p className="text-body tabular-nums text-muted-foreground">
                        {slotTime(slot.startingTime)} to{" "}
                        {slotTime(slot.endingTime)}, {slot.students} residents
                      </p>
                    </MobileRow>
                  );
                })}
              </MobileRows>
            </>
          )}
        </div>
      </DashboardSection>
    </>
  );
}
