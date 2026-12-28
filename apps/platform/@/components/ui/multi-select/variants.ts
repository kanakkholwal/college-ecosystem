import { tv, type VariantProps } from "tailwind-variants";
import type { BadgeSize } from "@/components/ui/badge/variants";
import { combobox } from "@/components/ui/combobox/variants";
import { fieldGroup } from "@/lib/control";

export const multiSelect = tv({
  slots: {
    // The whole field anchors the list, so it drops straight below at full width.
    // The end padding keeps chips clear of the pinned chevron, and of Clear when it shows.
    root: [
      "relative flex w-full min-w-0 flex-wrap items-center gap-1 pe-8 has-[[data-slot=multi-select-clear]]:pe-14",
      fieldGroup({ kind: "trigger" }),
    ],
    // Chips sit above the trigger overlay; only their remove buttons take the pointer.
    chip: "pop-in pointer-events-none relative z-1 max-w-40 gap-1 bg-background pr-0.5",
    chipLabel: "min-w-0 truncate",
    chipRemove:
      "pointer-events-auto relative inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none after:absolute after:-inset-1 transition-colors hover:bg-foreground/[0.08] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3",
    more: "pop-in relative z-1",
    // The trigger covers the field, so a click anywhere opens it and it never wraps onto its own line.
    trigger: [
      "group/trigger absolute inset-0 flex cursor-pointer items-center rounded-[inherit] text-left text-foreground outline-none",
      "data-[placeholder]:text-muted-foreground",
    ],
    status: "m-0 px-3 py-2 text-muted-foreground text-xs",
    clear:
      "absolute end-7 top-1/2 z-1 inline-flex size-6 shrink-0 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none transition-colors after:absolute after:-inset-1 hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none [&_svg]:size-3",
    chevron: [
      "absolute end-2.5 top-1/2 size-3.5 shrink-0 -translate-y-1/2 text-muted-foreground transition-transform duration-[var(--duration-exit)] ease-[var(--ease-ui-out)] motion-reduce:transition-none",
      "group-data-[popup-open]/trigger:rotate-180 group-data-[state=open]/trigger:rotate-180 group-data-[popup-open]/trigger:duration-[var(--duration-dropdown)] group-data-[state=open]/trigger:duration-[var(--duration-dropdown)]",
    ],
    // As wide as the field: Base UI sets --anchor-width, bits-ui --bits-popover-anchor-width.
    content:
      "w-[var(--anchor-width,var(--bits-popover-anchor-width))] min-w-56 overflow-hidden rounded-(--menu-radius) p-0",
    list: "",
    item: "justify-start",
    // The row takes the click and dims when disabled, so the drawn Checkbox stays inert.
    box: "pointer-events-none",
  },
  variants: {
    // Field height on the control ladder: inner rows are the height minus the rim (border + padding),
    // so chips never push it taller. The popup is Combobox's, row for row.
    size: {
      sm: {
        root: "min-h-8 rounded-md px-1 py-0.5 text-xs",
        trigger: "ps-2.5",
        list: combobox({ size: "sm" }).list(),
      },
      default: {
        root: "min-h-9 rounded-lg px-1 py-0.5 text-sm",
        trigger: "ps-3",
        list: combobox({ size: "default" }).list(),
      },
      lg: {
        root: "min-h-10 rounded-lg px-1 py-0.5 text-sm",
        trigger: "ps-3.5",
        list: combobox({ size: "lg" }).list(),
      },
      xl: {
        root: "min-h-12 rounded-xl px-1.5 py-1 text-base",
        trigger: "ps-4",
        list: combobox({ size: "xl" }).list(),
      },
    },
  },
  defaultVariants: { size: "default" },
});

export type MultiSelectSize = NonNullable<
  VariantProps<typeof multiSelect>["size"]
>;

export interface MultiSelectOption {
  value: string;
  label: string;
  /** Extra words the search matches. */
  keywords?: string;
  disabled?: boolean;
}

export interface MultiSelectLabels {
  placeholder: string;
  search: string;
  empty: string;
  selectAll: string;
  clear: string;
  remove: string;
  /** Read after a chosen option, as the list's own highlight uses aria-selected. */
  selected: string;
  /** `{count}` hidden chips. */
  more: string;
  /** `{value}` is the text typed in the search. */
  create: string;
  loading: string;
  /** `{count}` is the `max` choices. */
  limit: string;
}

export const MULTI_SELECT_LABELS: MultiSelectLabels = {
  placeholder: "Select…",
  search: "Search…",
  empty: "No matches",
  selectAll: "Select all",
  clear: "Clear selection",
  remove: "Remove",
  selected: "selected",
  more: "+{count}",
  create: "Create “{value}”",
  loading: "Loading…",
  limit: "Up to {count} choices",
};

/** Toggles one value, keeping the options' order. */
export function toggleValue(
  options: MultiSelectOption[],
  value: string[],
  item: string
): string[] {
  const next = new Set(value);
  if (next.has(item)) next.delete(item);
  else next.add(item);
  return options.filter((o) => next.has(o.value)).map((o) => o.value);
}

/** The chip Badge size for each field size: chips fit the field's inner row. */
export const MULTI_SELECT_CHIP: Record<MultiSelectSize, BadgeSize> = {
  sm: "sm",
  default: "default",
  lg: "default",
  xl: "lg",
};
