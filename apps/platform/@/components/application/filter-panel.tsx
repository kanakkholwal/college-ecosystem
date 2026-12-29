"use client";

import { Check, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";

export type FilterOption = {
  key: string;
  label: string;
  values: { value: string; label: string }[];
};

type FilterPanelProps = {
  title: string;
  description: string;
  options: FilterOption[];
  getValue: (key: string) => string | null;
  onSelect: (key: string, value: string) => void;
  onClearAll: () => void;
  activeCount: number;
};

/** Long or wordy option sets read better as a radio list than as wrapping chips. */
const asList = (option: FilterOption) =>
  option.values.length > 8 || option.values.some((v) => v.label.length > 18);

export function FilterPanel({
  title,
  description,
  options,
  getValue,
  onSelect,
  onClearAll,
  activeCount,
}: FilterPanelProps) {
  const [open, setOpen] = useState(false);
  const isDesktop = useMediaQuery("(min-width: 768px)");

  const trigger = (
    <Button
      type="button"
      variant={activeCount > 0 ? "default_soft" : "secondary"}
      size={activeCount > 0 ? "sm" : "icon-sm"}
      aria-label={
        activeCount > 0 ? `Filters, ${activeCount} applied` : "Filters"
      }
      onClick={() => setOpen(true)}
    >
      <SlidersHorizontal />
      {activeCount > 0 && (
        <span aria-hidden="true" className="tabular-nums">
          {activeCount}
        </span>
      )}
    </Button>
  );

  const body = (
    <>
      <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-3">
        <div className="min-w-0">
          {isDesktop ? (
            <>
              <SheetTitle className="text-lg font-medium">{title}</SheetTitle>
              <SheetDescription className="text-sm">
                {description}
              </SheetDescription>
            </>
          ) : (
            <>
              <DrawerTitle className="text-lg font-medium">{title}</DrawerTitle>
              <DrawerDescription className="text-sm">
                {description}
              </DrawerDescription>
            </>
          )}
        </div>
      </div>

      <ScrollArea
        maxHeight="100%"
        scrollbar="hidden"
        className="min-h-0 flex-1"
      >
        <div className="flex flex-col gap-6 px-5 py-3">
          {options.map((option) => (
            <FilterGroup
              key={option.key}
              option={option}
              selected={getValue(option.key)}
              onSelect={(value) => onSelect(option.key, value)}
            />
          ))}
        </div>
      </ScrollArea>

      <div className="flex items-center justify-between gap-3 bg-card px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button
          type="button"
          variant="ghost"
          disabled={activeCount === 0}
          onClick={onClearAll}
        >
          Clear all
        </Button>
        <Button type="button" variant="dark" onClick={() => setOpen(false)}>
          Show results
        </Button>
      </div>
    </>
  );

  return (
    <>
      {trigger}
      {isDesktop ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side="right"
            className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
          >
            {body}
          </SheetContent>
        </Sheet>
      ) : (
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent className="flex max-h-[85svh] flex-col">
            {body}
          </DrawerContent>
        </Drawer>
      )}
    </>
  );
}

function FilterGroup({
  option,
  selected,
  onSelect,
}: {
  option: FilterOption;
  selected: string | null;
  onSelect: (value: string) => void;
}) {
  const list = asList(option);
  const current = selected ?? "all";
  const labelId = `filter-${option.key}`;

  return (
    <fieldset className="flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className="mb-2 flex w-full items-baseline justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {option.label.replace(/^By\s+/i, "")}
        </span>
        {selected && (
          <button
            type="button"
            onClick={() => onSelect("all")}
            className="rounded-sm text-caption font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            Reset
          </button>
        )}
      </legend>

      <div
        className={
          list
            ? "flex flex-col gap-0.5 rounded-xl bg-card p-1"
            : "flex flex-wrap gap-2"
        }
      >
        {option.values.map((item) => {
          const checked = String(current) === String(item.value);
          return (
            <label
              key={item.value}
              className={cn(
                "cursor-pointer transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-ring",
                list
                  ? "flex h-9 w-full items-center justify-between gap-3 rounded-lg px-3 text-sm"
                  : "flex h-8 items-center gap-1.5 rounded-full px-3 text-sm",
                list &&
                  (checked
                    ? "bg-background font-medium text-foreground shadow-(--surface-shadow) dark:bg-popover"
                    : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"),
                !list &&
                  (checked
                    ? "bg-primary/10 font-medium text-primary"
                    : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground")
              )}
            >
              <input
                type="radio"
                name={labelId}
                value={item.value}
                checked={checked}
                onChange={() => onSelect(item.value)}
                className="sr-only"
              />
              <span className="min-w-0 truncate">{item.label}</span>
              {checked && (
                <Check
                  aria-hidden="true"
                  className={cn("size-4 shrink-0", list && "text-primary")}
                />
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
