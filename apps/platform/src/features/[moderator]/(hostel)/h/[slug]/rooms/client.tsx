"use client";

import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  Lock,
  LockOpen,
  RotateCcw,
} from "lucide-react";
import { useId, useState } from "react";
import { readSheet as readXlsxFile } from "read-excel-file/browser";
import {
  ToolbarSearch,
  ToolbarSegments,
} from "@/components/application/hostel/toolbar";
import {
  DataFrame,
  FigureStrip,
  FileDrop,
  FrameFooter,
  Notice,
  Pill,
  Stepper,
  TableFrame,
  Td,
  Th,
} from "@/components/application/hostel/ui";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import {
  addHostelRooms,
  lockToggleRoom,
} from "~/actions/hostel.allotment-process";
import { callAction } from "~/lib/call-action";
import { useRouter } from "~/lib/router";

export function RoomToolbar({ capacities }: { capacities: string[] }) {
  return (
    <>
      <ToolbarSearch
        id="room-search"
        label="Search rooms"
        placeholder="Room number, e.g. 204"
      />
      <ToolbarSegments
        param="availability"
        label="Availability"
        options={[
          { value: "free", label: "Free beds" },
          { value: "full", label: "Full" },
          { value: "locked", label: "Locked" },
        ]}
      />
      {capacities.length > 1 && (
        <ToolbarSegments
          param="capacity"
          label="Beds per room"
          allLabel="Any size"
          options={capacities.map((v) => ({
            value: v,
            label: `${v} ${v === "1" ? "bed" : "beds"}`,
          }))}
        />
      )}
    </>
  );
}

/** Optimistic with rollback: the lock flips at once and reverts if the server refuses. */
export function RoomLockButton({
  roomId,
  roomNumber,
  locked,
}: {
  roomId: string;
  roomNumber: string;
  locked: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(locked);
  const [pending, setPending] = useState(false);

  const toggle = async () => {
    const previous = value;
    setValue(!previous);
    setPending(true);
    const res = await callAction(() => lockToggleRoom(roomId));
    setPending(false);
    if (!res.ok) {
      setValue(previous);
      toast.error(res.error);
      return;
    }
    setValue(res.data.isLocked);
    router.refresh();
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={toggle}
      disabled={pending}
      aria-label={`${value ? "Unlock" : "Lock"} room ${roomNumber}`}
    >
      {value ? <LockOpen aria-hidden="true" /> : <Lock aria-hidden="true" />}
      {value ? "Unlock" : "Lock"}
    </Button>
  );
}

type ParsedRoom = {
  row: number;
  roomNumber: string;
  capacity: number | null;
  problem: string | null;
};

// Sheets spell capacity as a word ("triple", "four seater"); rooms never exceed ten beds.
const CAPACITY_WORDS: Record<string, number> = {
  single: 1,
  one: 1,
  double: 2,
  two: 2,
  triple: 3,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

function parseCapacity(raw: unknown): number | null {
  if (typeof raw === "number") return raw;
  const text = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (!text) return null;
  const first = text.split(/\s+/)[0];
  const asNumber = Number(first);
  if (Number.isFinite(asNumber)) return asNumber;
  return CAPACITY_WORDS[first] ?? null;
}

const STEPS = ["Upload", "Match columns", "Review", "Done"];

export function ImportRooms({ hostelId }: { hostelId: string }) {
  const router = useRouter();
  const fileId = useId();
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<unknown[][]>([]);
  const [roomCol, setRoomCol] = useState("");
  const [capCol, setCapCol] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    added: number;
    skipped: { roomNumber: string; reason: string }[];
  } | null>(null);

  const reset = () => {
    setFileName("");
    setHeaders([]);
    setRows([]);
    setRoomCol("");
    setCapCol("");
    setReviewing(false);
    setResult(null);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const [head, ...body] = await readXlsxFile(file);
      const names = head.map((h) => String(h ?? "").trim());
      const data = body.filter((r) =>
        r.some((c) => c !== null && String(c).trim() !== "")
      );
      if (data.length === 0) {
        toast.error("That sheet has a header row but no data");
        return;
      }
      setFileName(file.name);
      setHeaders(names);
      setRows(data);
      setRoomCol(names.find((h) => /room/i.test(h)) ?? "");
      setCapCol(names.find((h) => /capacity|seater|beds?/i.test(h)) ?? "");
    } catch {
      toast.error("Couldn't read that file. Upload an .xlsx sheet.");
    }
  };

  const parsed: ParsedRoom[] = reviewing
    ? (() => {
        const seen = new Set<string>();
        const r = headers.indexOf(roomCol);
        const c = headers.indexOf(capCol);
        return rows.map((row, i) => {
          const roomNumber = String(row[r] ?? "").trim();
          const capacity = parseCapacity(row[c]);
          let problem: string | null = null;
          if (!roomNumber) problem = "Room number is empty";
          else if (seen.has(roomNumber)) problem = "Repeated in this file";
          else if (
            !capacity ||
            !Number.isInteger(capacity) ||
            capacity < 1 ||
            capacity > 7
          )
            problem = "Capacity must be a whole number from 1 to 7";
          if (roomNumber) seen.add(roomNumber);
          return { row: i + 2, roomNumber, capacity, problem };
        });
      })()
    : [];
  const valid = parsed.filter((p) => !p.problem);
  const problems = parsed.length - valid.length;

  const commit = async () => {
    setBusy(true);
    const res = await callAction(() =>
      addHostelRooms(
        hostelId,
        valid.map((p) => ({
          roomNumber: p.roomNumber,
          capacity: p.capacity ?? 1,
        }))
      )
    );
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setResult(res.data);
    router.refresh();
  };

  const step = result ? 4 : reviewing ? 3 : fileName ? 2 : 1;
  const columns = [
    ["Room number", roomCol, setRoomCol],
    ["Capacity", capCol, setCapCol],
  ] as const;

  return (
    <section aria-label="Import rooms" className="flex flex-col gap-6">
      <Stepper steps={STEPS} current={step} label="Import steps" />

      {step === 1 && (
        <FileDrop
          id={fileId}
          onFile={onFile}
          hint={
            <>
              One row per room, with a room number and a capacity column
              (&quot;2&quot;, &quot;Double&quot; and &quot;Two seater&quot; all
              work).
            </>
          }
        />
      )}

      {step === 2 && (
        <FieldSet>
          <FieldLegend>Match the columns</FieldLegend>
          <FieldDescription>
            <span className="font-medium text-foreground">{fileName}</span>,{" "}
            {rows.length} rows.
          </FieldDescription>
          <div className="grid gap-x-6 gap-y-5 @2xl:grid-cols-2">
            {columns.map(([label, value, set]) => (
              <Field key={label}>
                <FieldLabel htmlFor={`room-map-${label}`}>{label}</FieldLabel>
                <Select
                  value={value}
                  onValueChange={(v) => set(String(v ?? ""))}
                >
                  <SelectTrigger id={`room-map-${label}`} className="w-full">
                    <SelectValue
                      placeholder="Pick a column"
                      className="truncate text-left"
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {headers.filter(Boolean).map((h) => (
                      <SelectItem key={h} value={h}>
                        {h}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ))}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={reset}>
              <RotateCcw aria-hidden="true" />
              Choose another file
            </Button>
            <Button
              variant="default"
              onClick={() => setReviewing(true)}
              disabled={!roomCol || !capCol}
            >
              Check rows
            </Button>
          </div>
        </FieldSet>
      )}

      {step === 3 && (
        <div className="flex flex-col gap-4">
          <FigureStrip
            label="What the import will do"
            items={[
              { label: "Rows", value: parsed.length },
              { label: "Rooms ready", value: valid.length },
              {
                label: "Beds added",
                value: valid.reduce((a, p) => a + (p.capacity ?? 0), 0),
              },
              {
                label: "Problems, skipped",
                value: problems,
                tone: problems > 0 ? "text-destructive" : undefined,
              },
            ]}
          />
          <DataFrame label="Rooms in the file">
            <TableFrame
              caption="Rooms in the file"
              variant="tile"
              className="max-h-96 overflow-y-auto"
            >
              <thead>
                <tr>
                  <Th className="w-16">Row</Th>
                  <Th>Room</Th>
                  <Th>Beds</Th>
                  <Th>Result</Th>
                </tr>
              </thead>
              <tbody>
                {parsed.slice(0, 300).map((p) => (
                  <tr key={p.row} className="group/row">
                    <Td className="tabular-nums text-muted-foreground">
                      {p.row}
                    </Td>
                    <Td className="font-mono">{p.roomNumber || "empty"}</Td>
                    <Td className="tabular-nums">{p.capacity ?? "unknown"}</Td>
                    <Td>
                      <Pill
                        Icon={p.problem ? CircleAlert : CircleCheck}
                        tone={p.problem ? "text-destructive" : "text-success"}
                      >
                        {p.problem ?? "Ready"}
                      </Pill>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableFrame>
            {parsed.length > 300 && (
              <FrameFooter>
                Showing the first 300 of {parsed.length} rows.
              </FrameFooter>
            )}
          </DataFrame>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setReviewing(false)}>
              <ArrowLeft aria-hidden="true" />
              Back to columns
            </Button>
            <Button
              variant="default"
              onClick={commit}
              disabled={busy || valid.length === 0}
            >
              {busy && (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              )}
              Add {valid.length} rooms
            </Button>
          </div>
        </div>
      )}

      {step === 4 && result && (
        <div className="flex flex-col gap-4">
          <Notice tone="success" Icon={CircleCheck}>
            <span className="font-medium">Added {result.added} rooms</span>
            {result.skipped.length > 0 && (
              <span className="mt-1 block text-muted-foreground">
                Skipped:{" "}
                {result.skipped
                  .slice(0, 20)
                  .map((s) => `${s.roomNumber} (${s.reason.toLowerCase()})`)
                  .join(", ")}
                {result.skipped.length > 20 &&
                  ` and ${result.skipped.length - 20} more`}
              </span>
            )}
          </Notice>
          <div className="flex justify-end">
            <Button variant="outline" onClick={reset}>
              Import another file
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
