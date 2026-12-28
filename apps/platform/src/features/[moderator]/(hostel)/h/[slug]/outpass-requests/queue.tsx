"use client";

import { CalendarClock, CircleCheck, MapPin } from "lucide-react";
import { useState } from "react";
import { OutpassActionFooter } from "@/components/application/hostel/outpass-actions";
import {
  FrameState,
  OutpassStatusTag,
  Pill,
  REASON_LABEL,
  shortDateTime,
  TILE,
} from "@/components/application/hostel/ui";
import { cn } from "@/lib/utils";
import type { OutpassQueueItem } from "~/actions/hostel.outpass";
import { useRouter } from "~/lib/router";

export function OutpassQueue({ items }: { items: OutpassQueueItem[] }) {
  const router = useRouter();
  const [decided, setDecided] = useState<Set<string>>(new Set());
  const open = items.filter((item) => !decided.has(item._id));

  if (open.length === 0) {
    return (
      <FrameState
        icon={<CircleCheck />}
        title="Queue is clear"
        description="New requests from residents appear here, oldest first."
      />
    );
  }

  return (
    <ol className="flex flex-col gap-1" aria-label="Pending outpass requests">
      {open.map((item, index) => (
        <li
          key={item._id}
          className={cn(
            TILE,
            "flex flex-col gap-4 p-4 @3xl:flex-row @3xl:items-center @3xl:justify-between @3xl:gap-6"
          )}
        >
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-caption tabular-nums text-muted-foreground">
                #{index + 1}
              </span>
              <h4 className="truncate text-body-lg font-medium text-foreground">
                {item.student?.name ?? "Unknown student"}
              </h4>
              <OutpassStatusTag status="pending" />
            </div>
            <p className="font-mono text-caption text-muted-foreground">
              {item.student?.rollNumber ?? "No roll number"}, room{" "}
              {item.roomNumber}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-body">
              <Pill>{REASON_LABEL[item.reason] ?? item.reason}</Pill>
              <span className="inline-flex items-center gap-1.5 tabular-nums text-foreground">
                <CalendarClock
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <span>
                  <span className="sr-only">Out </span>
                  {shortDateTime(item.expectedOutTime)}
                </span>
                <span className="text-muted-foreground" aria-hidden="true">
                  to
                </span>
                <span>
                  <span className="sr-only">, back by </span>
                  {shortDateTime(item.expectedInTime)}
                </span>
              </span>
            </div>
            <p className="flex min-w-0 items-center gap-1.5 text-body text-foreground">
              <MapPin
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="sr-only">Going to </span>
              <span className="truncate" title={item.address}>
                {item.address}
              </span>
            </p>
            <p className="text-caption text-muted-foreground">
              Requested {shortDateTime(item.createdAt)}
            </p>
          </div>
          <OutpassActionFooter
            outpassId={item._id}
            studentName={item.student?.name}
            className="shrink-0"
            onDone={() => {
              setDecided((prev) => new Set(prev).add(item._id));
              router.refresh();
            }}
          />
        </li>
      ))}
    </ol>
  );
}
