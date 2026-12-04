import { tv, type VariantProps } from "tailwind-variants";

/** Class contract shared by Calendar and RangeCalendar in both ports. `--cell-size` sets the grid. */
export const calendar = tv({
  slots: {
    root: "group/calendar w-fit rounded-lg bg-background p-3 in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent",
    months: "relative flex flex-col gap-4 md:flex-row",
    month: "flex w-[calc(var(--cell-size)*7)] flex-col gap-4",
    // The month reads from the start edge, prev/next sit together at the end.
    nav: "absolute end-[calc((var(--cell-size)-var(--nav-size))/2)] top-0 z-10 flex h-(--cell-size) items-center gap-0.5",
    navButton:
      "size-(--nav-size) select-none rounded-full p-0 text-muted-foreground hover:text-foreground disabled:opacity-50 aria-disabled:opacity-50 rtl:rotate-180",
    header:
      "flex h-(--cell-size) w-full min-w-0 items-center justify-start gap-1 overflow-hidden ps-0 pe-[calc(var(--nav-size)*2+var(--cell-size)/2+--spacing(2))] font-medium text-sm",
    heading:
      "calendar-caption-in select-none font-medium text-foreground text-sm",
    // Month and year open their grids; the chevron turns with the grid it opened.
    captionButton: [
      "group/caption inline-flex h-(--nav-size) select-none items-center gap-1 rounded-lg px-2 font-medium text-foreground text-sm outline-none",
      "transition-[background-color,color,scale] duration-(--duration-fast) ease-[var(--ease-ui-out)] hover:bg-accent active:scale-[var(--press-scale-sm)]",
      "focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-accent motion-reduce:transition-none",
      "[&>svg]:size-3.5 [&>svg]:text-muted-foreground [&>svg]:transition-[rotate] [&>svg]:duration-(--duration-base) [&>svg]:ease-[var(--ease-ui-out)] aria-expanded:[&>svg]:rotate-180",
    ],
    captionYear:
      "text-muted-foreground tabular-nums hover:text-foreground aria-expanded:text-foreground",
    captionText: "calendar-caption-in inline-block",
    // The chooser overlays the hidden day grid, so switching views never resizes the calendar.
    stage: "relative",
    hiddenGrid: "invisible",
    // Cells match the caption buttons: compact pills centred in a 4 by 3 grid.
    choices:
      "calendar-choices-in absolute inset-0 grid min-w-0 grid-cols-4 grid-rows-3 place-items-center gap-x-1",
    choice: [
      "calendar-choice-in flex h-(--cell-size) w-full select-none items-center justify-center rounded-lg px-2 text-sm text-foreground tabular-nums outline-none",
      "transition-[background-color,color,scale] [transition-duration:var(--duration-instant),var(--duration-instant),var(--duration-slow)] ease-[var(--ease-ui-out)] hover:bg-accent active:scale-[var(--press-scale-sm)]",
      "focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:active:scale-100",
      "data-[current]:font-medium data-[current]:text-primary data-[selected]:bg-primary data-[selected]:font-medium data-[selected]:text-primary-foreground data-[selected]:hover:bg-(--primary-hover)",
    ],
    grid: "calendar-weeks-in flex w-full border-collapse flex-col",
    gridRow: "flex w-full",
    headCell:
      "flex w-(--cell-size) flex-1 select-none items-center justify-center font-medium text-(length:--head-text) text-muted-foreground",
    cell: "relative size-(--cell-size) flex-1 p-0 text-center text-(length:--day-text) focus-within:z-20",
    // Borderless: a label with a chevron that tints on hover.
    dropdown:
      "relative flex rounded-md transition-colors hover:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring",
    dropdownLabel:
      "flex h-(--nav-size) select-none items-center gap-1 rounded-md ps-1.5 pe-1 font-medium text-sm [&>svg]:size-3.5 [&>svg]:text-muted-foreground",
    // Cells are round and squish on press; today is a soft primary tint, selected a fill.
    day: [
      "flex size-(--cell-size) w-full select-none flex-col items-center justify-center gap-1 whitespace-nowrap rounded-full p-0 font-medium text-(length:--day-text) leading-none tabular-nums",
      "outline-none transition-[color,background-color,scale] [transition-duration:var(--duration-instant),var(--duration-instant),var(--duration-slow)] ease-[var(--ease-ui-out)] hover:bg-accent",
      "active:scale-95 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:active:scale-100",
      "data-[today]:bg-primary/10 data-[today]:text-primary data-[today]:hover:bg-primary/15",
      "data-[outside-month]:text-muted-foreground data-[outside-month]:opacity-50",
      "data-[disabled]:pointer-events-none data-[disabled]:text-muted-foreground data-[disabled]:opacity-50",
      "data-[unavailable]:text-muted-foreground data-[unavailable]:line-through",
      "data-[selected]:not-data-[range-middle]:bg-primary data-[selected]:not-data-[range-middle]:text-primary-foreground",
      "data-[selected]:not-data-[range-middle]:hover:bg-(--primary-hover)",
      "motion-reduce:transition-none",
    ],
    // The range track is a foreground tint: bg-muted equals card and popover, so it would vanish there.
    rangeCell: [
      "[&:has([data-range-middle])]:bg-foreground/[0.06]",
      "[&:has([data-range-start])]:rounded-s-full [&:has([data-range-start])]:bg-foreground/[0.06]",
      "[&:has([data-range-end])]:rounded-e-full [&:has([data-range-end])]:bg-foreground/[0.06]",
      "first:[&:has([data-range-middle])]:rounded-s-full last:[&:has([data-range-middle])]:rounded-e-full",
      // The previewed end: a fainter track that fades as it follows the pointer.
      "transition-[background-color] duration-(--duration-fast) ease-[var(--ease-ui-out)] motion-reduce:transition-none",
      "[&:has([data-highlighted]:not([data-selected]))]:bg-foreground/[0.04]",
      "first:[&:has([data-highlighted])]:rounded-s-full last:[&:has([data-highlighted])]:rounded-e-full",
    ],
    rangeDay:
      "data-[range-middle]:rounded-none data-[range-middle]:bg-transparent data-[range-middle]:text-foreground",
  },
  variants: {
    size: {
      sm: {
        root: "[--cell-size:--spacing(8)] [--nav-size:--spacing(6)] [--day-text:var(--text-sm)] [--head-text:var(--text-xs)]",
      },
      default: {
        root: "[--cell-size:--spacing(9)] [--nav-size:--spacing(7)] [--day-text:var(--text-sm)] [--head-text:var(--text-xs)]",
      },
      lg: {
        root: "[--cell-size:--spacing(10)] [--nav-size:--spacing(8)] [--day-text:var(--text-base)] [--head-text:var(--text-sm)]",
      },
    },
  },
  defaultVariants: { size: "default" },
});

export type CalendarSize = NonNullable<VariantProps<typeof calendar>["size"]>;
export type CalendarCaptionLayout =
  | "label"
  | "dropdown"
  | "dropdown-months"
  | "dropdown-years";
