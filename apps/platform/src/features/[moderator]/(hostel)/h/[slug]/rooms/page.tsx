import {
  ArrowLeft,
  BedDouble,
  CircleCheck,
  FileSpreadsheet,
  Lock,
  SearchX,
  TriangleAlert,
} from "lucide-react";
import { notFound } from "@tanstack/react-router";
import { Suspense } from "react";
import { KpiCard, KpiGrid } from "@/components/application/stats-card";
import {
  DataFrame,
  FRAME,
  FrameFooter,
  FrameState,
  MobileRow,
  MobileRows,
  OccupancyBar,
  Pill,
  TableFrame,
  Td,
  Th,
} from "@/components/application/hostel/ui";
import {
  WorkspaceHead,
  WorkspacePage,
} from "@/components/application/hostel/workspace";
import { ButtonLink } from "@/components/utils/link";
import { getHostelRooms } from "~/actions/hostel.allotment-process";
import { checkHostelManagerFn } from "~/lib/hostel-access.fn";
import { useServerData } from "~/lib/query";
import type { HostelRoomJson } from "~/models/allotment";
import { ImportRooms, RoomLockButton, RoomToolbar } from "./client";
import { RoomsBodySkeleton } from "./loading";

type RawParams = Record<string, string | string[] | undefined>;
type Filters = {
  query: string;
  availability: string | null;
  capacity: string | null;
};

const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default function RoomsPage({
  params,
  searchParams,
}: {
  params: { moderator: string; slug: string };
  searchParams: RawParams;
}) {
  const [{ moderator, slug }, raw] = [params, searchParams];
  const access = useServerData(["hostel-manager", slug], () =>
    checkHostelManagerFn({ data: slug })
  );
  if (!access.ok) throw notFound();
  const hostelId = access.hostel._id.toString();
  const base = `/${moderator}/h/${slug}`;
  const importing = one(raw.view) === "import";
  const filters: Filters = {
    query: (one(raw.query) ?? "").trim().toLowerCase(),
    availability: one(raw.availability) ?? null,
    capacity: one(raw.capacity) ?? null,
  };

  return (
    <WorkspacePage>
      <WorkspaceHead
        title={importing ? "Import rooms" : "Rooms"}
        description={
          importing
            ? "Rooms that already exist are skipped. Nothing is saved until you confirm."
            : "Beds, occupancy and locks for every room in this hostel."
        }
        actions={
          importing ? (
            <ButtonLink href={`${base}/rooms`} variant="outline">
              <ArrowLeft aria-hidden="true" />
              Back to rooms
            </ButtonLink>
          ) : (
            <ButtonLink href={`${base}/rooms?view=import`} variant="default">
              <FileSpreadsheet aria-hidden="true" />
              Import rooms
            </ButtonLink>
          )
        }
      />
      {importing ? (
        <ImportRooms hostelId={hostelId} />
      ) : (
        <Suspense fallback={<RoomsBodySkeleton />}>
          <RoomsBody hostelId={hostelId} base={base} filters={filters} />
        </Suspense>
      )}
    </WorkspacePage>
  );
}

const isFull = (r: HostelRoomJson) => r.occupied_seats >= r.capacity;

function matches(r: HostelRoomJson, f: Filters) {
  if (f.query && !r.roomNumber.toLowerCase().includes(f.query)) return false;
  if (f.availability === "free" && (isFull(r) || r.isLocked)) return false;
  if (f.availability === "full" && !isFull(r)) return false;
  if (f.availability === "locked" && !r.isLocked) return false;
  if (f.capacity && String(r.capacity) !== f.capacity) return false;
  return true;
}

// Filters run over the cached list, so changing one never refetches.
function RoomsBody({
  hostelId,
  base,
  filters,
}: {
  hostelId: string;
  base: string;
  filters: Filters;
}) {
  const res = useServerData(["hostel-rooms", hostelId], () =>
    getHostelRooms(hostelId)
  );
  if (!res.ok) {
    return (
      <div className={FRAME}>
        <FrameState
          tone="error"
          icon={<TriangleAlert />}
          title="Rooms couldn't load"
          description="Refresh the page to try again."
        />
      </div>
    );
  }
  const rooms = res.data;

  if (rooms.length === 0) {
    return (
      <div className={FRAME}>
        <FrameState
          icon={<BedDouble />}
          title="No rooms yet"
          description="Import a sheet of room numbers and capacities to start tracking beds."
          action={
            <ButtonLink href={`${base}/rooms?view=import`} variant="default">
              Import rooms
            </ButtonLink>
          }
        />
      </div>
    );
  }

  const beds = rooms.reduce((a, r) => a + r.capacity, 0);
  const taken = rooms.reduce((a, r) => a + r.occupied_seats, 0);
  const locked = rooms.filter((r) => r.isLocked).length;
  const capacities = [...new Set(rooms.map((r) => r.capacity))].sort(
    (a, b) => a - b
  );
  const shown = rooms.filter((r) => matches(r, filters));
  const summary = `${shown.length} of ${rooms.length} rooms`;

  return (
    <>
      <KpiGrid label="Room totals">
        <KpiCard label="Rooms" value={rooms.length} />
        <KpiCard
          label="Beds"
          value={beds}
          hint={`${taken.toLocaleString("en-IN")} taken`}
        />
        <KpiCard
          label="Free beds"
          value={Math.max(0, beds - taken)}
          hint="Across all rooms, locked included"
        />
        <KpiCard
          label="Locked rooms"
          value={locked}
          hint={locked > 0 ? "Closed to room selection" : "None locked"}
        />
      </KpiGrid>
      <DataFrame
        label="Rooms"
        toolbar={<RoomToolbar capacities={capacities.map(String)} />}
      >
        {shown.length === 0 ? (
          <FrameState
            icon={<SearchX />}
            title="No rooms match"
            description="Try another room number, or clear the filters."
            action={
              <ButtonLink href="?" variant="outline">
                Clear search and filters
              </ButtonLink>
            }
          />
        ) : (
          <>
            <TableFrame
              caption={summary}
              variant="tile"
              className="hidden @2xl:block"
            >
              <thead>
                <tr>
                  <Th>Room</Th>
                  <Th>Beds taken</Th>
                  <Th>Status</Th>
                  <Th className="text-right">
                    <span className="sr-only">Lock</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {shown.map((room) => (
                  <tr key={room._id} className="group/row">
                    <Td className="font-mono font-medium">{room.roomNumber}</Td>
                    <Td className="tabular-nums">
                      <span className="flex items-center gap-3">
                        {room.occupied_seats} of {room.capacity}
                        <OccupancyBar
                          taken={room.occupied_seats}
                          total={room.capacity}
                          className="w-24"
                        />
                      </span>
                    </Td>
                    <Td>
                      <RoomStatus room={room} />
                    </Td>
                    <Td className="text-right">
                      <RoomLockButton
                        roomId={room._id}
                        roomNumber={room.roomNumber}
                        locked={room.isLocked}
                      />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableFrame>
            <MobileRows label={summary}>
              {shown.map((room) => (
                <MobileRow key={room._id}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-body-lg font-medium text-foreground">
                      {room.roomNumber}
                    </span>
                    <RoomStatus room={room} />
                  </div>
                  <div className="flex items-center gap-3 text-body tabular-nums text-muted-foreground">
                    <span className="shrink-0">
                      {room.occupied_seats} of {room.capacity} beds
                    </span>
                    <OccupancyBar
                      taken={room.occupied_seats}
                      total={room.capacity}
                    />
                    <RoomLockButton
                      roomId={room._id}
                      roomNumber={room.roomNumber}
                      locked={room.isLocked}
                    />
                  </div>
                </MobileRow>
              ))}
            </MobileRows>
          </>
        )}
        <FrameFooter>
          <span aria-live="polite">{summary}</span>
        </FrameFooter>
      </DataFrame>
    </>
  );
}

function RoomStatus({ room }: { room: HostelRoomJson }) {
  if (room.isLocked) {
    return (
      <Pill Icon={Lock} tone="text-destructive">
        Locked
      </Pill>
    );
  }
  if (isFull(room)) return <Pill>Full</Pill>;
  return (
    <Pill Icon={CircleCheck} tone="text-success">
      {room.capacity - room.occupied_seats} free
    </Pill>
  );
}
