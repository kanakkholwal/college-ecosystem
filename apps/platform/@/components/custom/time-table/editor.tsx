"use client";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  CalendarRange,
  Layers,
  Plus,
  Save,
  Settings2,
  Trash2,
} from "lucide-react";
import { useParams, useRouter } from "~/lib/router";
import type React from "react";
import { useRef } from "react";
import { toast } from "@/components/ui/toast";
import {
  createTimeTable,
  deleteTimeTable,
  updateTimeTable,
} from "~/actions/common.time-table";
import {
  type RawTimetableType,
  rawTimetableSchema,
} from "~/constants/common.time-table";
import { getDepartmentName } from "~/constants/core.departments";
import { callAction } from "~/lib/call-action";
import type { TimeTableWithID } from "~/actions/common.time-table";
import { timetableEditHref } from "app/[moderator]/(higher_roles)/schedules/paths";
import { EditTimetableDialog, TimeTableMetaData } from "./components";
import { daysMap, timeMap } from "./constants";
import { useTimeTableStore } from "./store";
import { campusNow, DAY_COUNT, formatHour } from "./week";

export type TimeTableEditorProps =
  | {
      timetableData: TimeTableWithID;
      mode: "edit";
    }
  | {
      timetableData?: RawTimetableType;
      mode: "create";
    };

export const TimeTableEditor: React.FC<TimeTableEditorProps> = (
  editorProps
) => {
  const isInitialized = useRef<boolean>(false);
  const initialize = useTimeTableStore((state) => state.initialize);
  const setIsEditing = useTimeTableStore((state) => state.setIsEditing);
  const setDisabled = useTimeTableStore((state) => state.setDisabled);
  const disabled = useTimeTableStore((state) => state.disabled);
  const timetableData = useTimeTableStore((state) => state.timetableData);
  const router = useRouter();
  const { moderator } = useParams<{ moderator: string }>();

  // Seeds the shared store before the first paint so the grid never flashes the blank template.
  if (!isInitialized.current) {
    initialize(editorProps.timetableData, editorProps.mode);
    isInitialized.current = true;
  }

  const handleSaveTimetable = async () => {
    setIsEditing(false);
    setDisabled(true);

    const validatedData = rawTimetableSchema.safeParse(timetableData);

    if (!validatedData.success) {
      toast.error(validatedData.error.issues[0].message);
      setDisabled(false);
      return;
    }

    const toastId = toast.loading("Saving changes...");
    const res = await callAction(() =>
      editorProps.mode === "edit"
        ? updateTimeTable(
            (timetableData as TimeTableWithID)?._id,
            validatedData.data
          )
        : createTimeTable(validatedData.data)
    );
    setDisabled(false);
    if (!res.ok) {
      toast.error(res.error, { id: toastId });
      return;
    }
    toast.success("Timetable saved", { id: toastId });
    // The edit page is keyed by these fields, so a create or rename must move to the new URL.
    const href = timetableEditHref(moderator, validatedData.data);
    if (editorProps.mode === "create" || href !== window.location.pathname) {
      router.replace(href);
    }
  };

  const handleDeleteTimetable = async () => {
    const id = (timetableData as TimeTableWithID)?._id;
    if (!id) return;
    setDisabled(true);
    const toastId = toast.loading("Deleting...");
    const res = await callAction(() => deleteTimeTable(id));
    setDisabled(false);
    if (!res.ok) {
      toast.error(res.error, { id: toastId });
      return;
    }
    toast.success("Timetable deleted", { id: toastId });
    router.replace(`/${moderator}/schedules`);
  };

  const department = getDepartmentName(timetableData?.department_code);

  return (
    <div className="mx-auto flex w-full max-w-(--max-app-width) flex-col gap-6 pb-20">
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-card p-5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-background text-muted-foreground shadow-(--surface-shadow) dark:bg-popover">
            <CalendarRange className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-body-lg font-medium text-foreground">
              {timetableData?.sectionName || "Untitled timetable"}
            </h2>
            <p className="text-caption text-muted-foreground">
              {department === "other" ? "No department" : department} · Year{" "}
              {timetableData?.year || "-"} · Semester{" "}
              {timetableData?.semester || "-"}
            </p>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {editorProps.mode === "edit" && (
            <Button
              variant="destructive_soft"
              disabled={disabled}
              onClick={handleDeleteTimetable}
            >
              <Trash2 />
              Delete
            </Button>
          )}
          <Button
            variant="default"
            onClick={handleSaveTimetable}
            disabled={disabled}
          >
            <Save />
            {editorProps.mode === "create"
              ? "Create timetable"
              : "Save changes"}
          </Button>
        </div>
      </div>

      <Tabs
        defaultValue="timetable"
        variant="segment"
        size="sm"
        className="flex w-full flex-col gap-4"
      >
        <TabsList className="self-start">
          <TabsTrigger value="timetable" className="gap-1.5">
            <Layers className="size-4" aria-hidden="true" /> Week
          </TabsTrigger>
          <TabsTrigger value="metadata" className="gap-1.5">
            <Settings2 className="size-4" aria-hidden="true" /> Details
          </TabsTrigger>
        </TabsList>

        <TabsContent value="metadata" className="mt-0">
          <TimeTableMetaData className="max-w-3xl" />
        </TabsContent>

        <TabsContent value="timetable" className="mt-0 flex flex-col gap-3">
          <EditTimetableDialog />
          <p className="text-body text-muted-foreground">
            Select a slot to add or edit its classes.
          </p>
          <WeekEditorGrid />
        </TabsContent>
      </Tabs>
    </div>
  );
};

const STICKY_CELL = "bg-background dark:bg-popover";

/**
 * Header, time column and slots share one grid inside one scroll box, so they cannot drift apart.
 * The box scrolls on both axes so the header row (top) and the time column (left) can stick.
 */
function WeekEditorGrid() {
  const timetableData = useTimeTableStore((state) => state.timetableData);
  const setEditingEvent = useTimeTableStore((state) => state.setEditingEvent);
  const setIsEditing = useTimeTableStore((state) => state.setIsEditing);

  const { dayIndex: nowDay } = campusNow();
  const todayIndex = nowDay < DAY_COUNT ? nowDay : -1;
  const days = Array.from(daysMap.entries());
  const columns = `5rem repeat(${days.length}, minmax(8.5rem, 1fr))`;

  return (
    <div className="rounded-2xl bg-card p-1">
      <div className="max-h-[min(52rem,calc(100dvh-10rem))] overflow-auto overscroll-x-contain rounded-xl bg-background shadow-(--surface-shadow) dark:bg-popover">
        <div
          className="grid min-w-[47.5rem]"
          style={{ gridTemplateColumns: columns }}
        >
          <div
            className={cn(
              "sticky top-0 left-0 z-30 border-b border-border",
              STICKY_CELL
            )}
          >
            <span className="sr-only">Time</span>
          </div>
          {days.map(([index, day]) => {
            const isToday = todayIndex === index;
            return (
              <div
                key={index}
                className={cn(
                  "sticky top-0 z-20 flex h-11 items-center justify-center gap-2 border-b border-l border-border px-2 text-body font-medium",
                  STICKY_CELL,
                  isToday ? "text-primary" : "text-foreground"
                )}
              >
                {day}
                {isToday && (
                  <span className="rounded-full bg-primary/10 px-2 text-caption font-medium">
                    Today
                  </span>
                )}
              </div>
            );
          })}

          {Array.from(timeMap.keys()).map((timeIndex, row) => {
            const lastRow = row === timeMap.size - 1;
            return [
              <div
                key={`time-${timeIndex}`}
                className={cn(
                  "sticky left-0 z-10 whitespace-nowrap px-2 pt-2 text-right text-caption tabular-nums text-muted-foreground",
                  STICKY_CELL,
                  !lastRow && "border-b border-border"
                )}
              >
                {formatHour(timeIndex)}
              </div>,
              ...days.map(([dayIndex, day]) => {
                const events =
                  timetableData.schedule[dayIndex]?.timeSlots[timeIndex]
                    ?.events || [];
                const isToday = todayIndex === dayIndex;
                return (
                  <button
                    key={`${dayIndex}-${timeIndex}`}
                    type="button"
                    aria-label={`${day} ${formatHour(timeIndex)}: ${
                      events.length
                        ? events.map((e) => e.title).join(", ")
                        : "empty, add a class"
                    }`}
                    onClick={() => {
                      setIsEditing(true);
                      setEditingEvent({
                        dayIndex,
                        timeSlotIndex: timeIndex,
                        eventIndex: 0,
                      });
                    }}
                    className={cn(
                      "group flex min-h-20 min-w-0 flex-col gap-1 border-l border-border p-1.5 text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                      !lastRow && "border-b",
                      isToday
                        ? "bg-primary/5 hover:bg-primary/10"
                        : "hover:bg-muted"
                    )}
                  >
                    {events.length > 0 ? (
                      events.map((event, idx) => (
                        <span
                          key={event._id || idx}
                          className="flex min-w-0 flex-col rounded-lg bg-primary/10 px-2 py-1.5 transition-colors duration-150 group-hover:bg-primary/15"
                        >
                          <span className="line-clamp-2 text-body font-medium text-foreground">
                            {event.title}
                          </span>
                          {(event.heldBy || event.description) && (
                            <span className="line-clamp-1 text-caption text-muted-foreground">
                              {event.heldBy || event.description}
                            </span>
                          )}
                        </span>
                      ))
                    ) : (
                      <span className="m-auto flex items-center gap-1 rounded-full bg-background px-2 py-0.5 text-caption font-medium text-foreground opacity-0 shadow-(--surface-shadow) dark:bg-popover transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                        <Plus className="size-3.5" aria-hidden="true" />
                        Add class
                      </span>
                    )}
                  </button>
                );
              }),
            ];
          })}
        </div>
      </div>
    </div>
  );
}
