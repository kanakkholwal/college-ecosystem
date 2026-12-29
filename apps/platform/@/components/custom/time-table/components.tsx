"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { nanoid } from "nanoid";
import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { RawEvent } from "~/constants/common.time-table";
import { DEPARTMENTS_LIST } from "~/constants/core.departments";
import { daysMap } from "./constants";
import { useTimeTableStore } from "./store";
import { formatHour } from "./week";

const blankEvent = (): RawEvent => ({
  _id: nanoid(),
  title: "",
  description: "",
  heldBy: "",
});

const SLOT_FORM_ID = "timetable-slot-form";

export const EditTimetableDialog: React.FC = () => {
  const {
    timetableData,
    editingEvent,
    isEditing,
    setIsEditing,
    setEditingEvent,
    updateEvent,
    deleteEvent,
  } = useTimeTableStore();

  const [newEvent, setNewEvent] = useState<RawEvent>(blankEvent);

  useEffect(() => {
    const event =
      timetableData.schedule[editingEvent.dayIndex]?.timeSlots[
        editingEvent.timeSlotIndex
      ]?.events[editingEvent.eventIndex];
    setNewEvent(isEditing && event ? event : blankEvent());
  }, [isEditing, editingEvent, timetableData.schedule]);

  const handleEventChange = (field: keyof RawEvent, value: string) => {
    setNewEvent((prev) => ({ ...prev, [field]: value }));
  };

  const currentEvents =
    timetableData.schedule[editingEvent.dayIndex]?.timeSlots[
      editingEvent.timeSlotIndex
    ]?.events || [];
  const isCreatingNew = editingEvent.eventIndex >= currentEvents.length;
  const day = daysMap.get(editingEvent.dayIndex) ?? "";
  const time = `${formatHour(editingEvent.timeSlotIndex)} to ${formatHour(
    editingEvent.timeSlotIndex + 1
  )}`;

  // deleteEvent acts on editingEvent; zustand sets synchronously, so point it at the row first.
  const removeAt = (idx: number) => {
    setEditingEvent({ ...editingEvent, eventIndex: idx });
    deleteEvent();
    setEditingEvent({ ...editingEvent, eventIndex: currentEvents.length - 1 });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newEvent.title.trim()) return;
    updateEvent(newEvent);
    setIsEditing(false);
  };

  return (
    <Sheet open={isEditing} onOpenChange={setIsEditing}>
      <SheetContent className="w-full gap-0 overflow-hidden p-0 sm:max-w-md">
        <SheetHeader className="items-start px-6 pt-6 pb-4">
          <div className="min-w-0">
            <SheetTitle className="text-subheading font-medium">
              {day}
            </SheetTitle>
            <SheetDescription className="text-body tabular-nums">
              {time}
            </SheetDescription>
          </div>
          <SheetClose className="-mt-1 -mr-2" />
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {currentEvents.length > 0 && (
            <section
              aria-labelledby="slot-classes"
              className="flex flex-col gap-2"
            >
              <h3
                id="slot-classes"
                className="text-caption font-medium text-muted-foreground"
              >
                Classes in this slot
              </h3>
              <ul className="flex flex-col gap-1 rounded-2xl bg-card p-1">
                {currentEvents.map((event, idx) => {
                  const active = editingEvent.eventIndex === idx;
                  const meta = [event.heldBy, event.description]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <li
                      key={event?._id || idx}
                      className={cn(
                        "flex items-center gap-2 rounded-xl py-2 pr-2 pl-3",
                        active
                          ? "bg-primary/10"
                          : "bg-background shadow-(--surface-shadow) dark:bg-popover"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-body font-medium text-foreground">
                          {event.title || "Untitled class"}
                        </p>
                        <p className="truncate text-caption text-muted-foreground">
                          {meta || "No faculty or room yet"}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-pressed={active}
                        aria-label={`Edit ${event.title || "class"}`}
                        onClick={() =>
                          setEditingEvent({ ...editingEvent, eventIndex: idx })
                        }
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive-strong hover:bg-destructive/10 hover:text-destructive-strong"
                        aria-label={`Remove ${event.title || "class"}`}
                        onClick={() => removeAt(idx)}
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  );
                })}
                <li>
                  <button
                    type="button"
                    aria-pressed={isCreatingNew}
                    onClick={() =>
                      setEditingEvent({
                        ...editingEvent,
                        eventIndex: currentEvents.length,
                      })
                    }
                    className={cn(
                      "flex h-10 w-full items-center justify-center gap-2 rounded-xl text-body font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                      isCreatingNew
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    Add another class
                  </button>
                </li>
              </ul>
            </section>
          )}

          <form id={SLOT_FORM_ID} onSubmit={handleSubmit}>
            <FieldSet>
              <FieldLegend>
                {isCreatingNew ? "New class" : "Edit class"}
              </FieldLegend>
              <FieldGroup className="gap-5">
                <Field>
                  <FieldLabel htmlFor="event-title">Course</FieldLabel>
                  <Input
                    id="event-title"
                    required
                    value={newEvent.title}
                    onChange={(e) => handleEventChange("title", e.target.value)}
                    placeholder="CS-201 Data Structures"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="event-faculty">Faculty</FieldLabel>
                  <Input
                    id="event-faculty"
                    value={newEvent.heldBy ?? ""}
                    onChange={(e) =>
                      handleEventChange("heldBy", e.target.value)
                    }
                    placeholder="Dr. Sharma"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="event-desc">Room and notes</FieldLabel>
                  <Textarea
                    id="event-desc"
                    value={newEvent.description ?? ""}
                    onChange={(e) =>
                      handleEventChange("description", e.target.value)
                    }
                    placeholder="LH-3, lab group A"
                    className="min-h-20 resize-none"
                  />
                </Field>
              </FieldGroup>
            </FieldSet>
          </form>
        </div>

        <SheetFooter className="px-6 pt-2 pb-6">
          <Button variant="ghost" onClick={() => setIsEditing(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={SLOT_FORM_ID}
            variant="default"
            disabled={!newEvent.title.trim()}
          >
            {isCreatingNew ? "Add to timetable" : "Save class"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

export const TimeTableMetaData = ({
  className,
}: React.ComponentProps<"div">) => {
  const { timetableData, setTimetableData } = useTimeTableStore();

  const handleChange = useCallback(
    <T extends keyof typeof timetableData>(
      field: T,
      value: (typeof timetableData)[T]
    ) => {
      setTimetableData({ ...timetableData, [field]: value });
    },
    [timetableData, setTimetableData]
  );

  return (
    <div className={cn("@container", className)}>
      <FieldSet>
        <FieldLegend>Section details</FieldLegend>
        <FieldDescription>
          Students find the timetable by department, year and semester.
        </FieldDescription>
        <FieldGroup className="grid gap-x-6 gap-y-5 @2xl:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="tt-section">Section name</FieldLabel>
            <Input
              id="tt-section"
              placeholder="CSE-A"
              value={timetableData.sectionName}
              onChange={(e) => handleChange("sectionName", e.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="tt-department">Department</FieldLabel>
            <Select
              value={timetableData.department_code}
              onValueChange={(val) => handleChange("department_code", val)}
              items={DEPARTMENTS_LIST.map((dept) => ({
                value: dept.code,
                label: dept.name,
              }))}
            >
              <SelectTrigger id="tt-department">
                <SelectValue
                  placeholder="Computer Science and Engineering"
                  className="truncate text-left"
                />
              </SelectTrigger>
              <SelectContent>
                {DEPARTMENTS_LIST.map((dept) => (
                  <SelectItem key={dept.code} value={dept.code}>
                    <span className="font-medium">{dept.short}</span>
                    <span className="truncate text-caption text-muted-foreground">
                      {dept.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="tt-year">Year</FieldLabel>
            <Input
              id="tt-year"
              type="number"
              inputMode="numeric"
              min={1}
              max={5}
              placeholder="2"
              value={timetableData.year}
              onChange={(e) => handleChange("year", Number(e.target.value))}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="tt-semester">Semester</FieldLabel>
            <Input
              id="tt-semester"
              type="number"
              inputMode="numeric"
              min={1}
              max={10}
              placeholder="3"
              value={timetableData.semester}
              onChange={(e) => handleChange("semester", Number(e.target.value))}
            />
          </Field>
        </FieldGroup>
      </FieldSet>
    </div>
  );
};
