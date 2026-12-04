import { tv, type VariantProps } from "tailwind-variants";

export const toggleGroup = tv({
  slots: {
    root: "inline-flex items-center gap-0.5",
    // Single-select items are role=radio/aria-checked, not aria-pressed; data-pressed
    // is the one presence attribute Base UI sets unconditionally in both modes.
    item: [
      "inline-flex items-center justify-center gap-1.5 font-medium text-muted-foreground outline-none",
      "transition-[color,background-color,box-shadow,scale] duration-(--duration-fast) ease-[var(--ease-smooth)] motion-reduce:transition-none",
      "hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[var(--press-scale-sm)]",
      "disabled:pointer-events-none disabled:opacity-50 data-[pressed]:text-foreground data-[state=on]:text-foreground",
      "[&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0",
    ],
    indicator: "hidden",
  },
  variants: {
    variant: {
      default: {
        root: "bg-card",
        item: "data-[pressed]:bg-foreground/[0.08] data-[state=on]:bg-foreground/[0.08]",
      },
      outline: {
        root: "bg-transparent",
        item: "data-[pressed]:bg-foreground/[0.08] data-[state=on]:bg-foreground/[0.08]",
      },
      // One raised pill slides in a pill track; same track, pill and steps as segment Tabs.
      segmented: {
        root: "relative isolate bg-foreground/[0.06]",
        item: "relative z-1",
        indicator: [
          "pointer-events-none absolute top-0 left-0 block bg-background shadow-surface",
          "data-[ready=true]:transition-[translate,width,height,opacity] data-[ready=true]:duration-(--duration-spring-snappy) data-[ready=true]:ease-(--ease-spring-snappy) motion-reduce:transition-none",
        ],
      },
      // Separate pill chips that wrap, for filters and topic pickers.
      chip: {
        root: "flex-wrap gap-2 border-0 bg-transparent",
        item: "border border-border bg-background data-[pressed]:border-primary/40 data-[pressed]:bg-primary/10 data-[state=on]:border-primary/40 data-[state=on]:bg-primary/10",
      },
    },
    // The whole group sits on the control ladder: items are the height minus the rim
    // (border + padding), and their radius is the group's minus that same inset.
    size: {
      sm: {
        root: "h-8 rounded-md p-0.5",
        item: "h-6.5 rounded-[calc(var(--radius-md)-3px)] px-2 text-xs [&_svg]:size-3.5",
        indicator: "rounded-[calc(var(--radius-md)-3px)]",
      },
      default: {
        root: "h-9 rounded-lg p-0.5",
        item: "h-7.5 rounded-[calc(var(--radius-lg)-3px)] px-2.5 text-sm [&_svg]:size-4",
        indicator: "rounded-[calc(var(--radius-lg)-3px)]",
      },
      lg: {
        root: "h-10 rounded-lg p-0.5",
        item: "h-8.5 rounded-[calc(var(--radius-lg)-3px)] px-3 text-sm [&_svg]:size-4",
        indicator: "rounded-[calc(var(--radius-lg)-3px)]",
      },
      xl: {
        root: "h-12 rounded-xl p-1",
        item: "h-9.5 rounded-[calc(var(--radius-xl)-5px)] px-3.5 text-base [&_svg]:size-4.5",
        indicator: "rounded-[calc(var(--radius-xl)-5px)]",
      },
    },
  },
  // Chips drop the shared rim: the group grows with its rows and each chip is a full pill.
  compoundVariants: [
    {
      variant: "segmented",
      class: {
        root: "rounded-full",
        item: "rounded-full",
        indicator: "rounded-full",
      },
    },
    { variant: "segmented", size: "sm", class: { item: "h-7 px-2.5" } },
    {
      variant: "segmented",
      size: "default",
      class: { root: "p-1", item: "h-7 px-4" },
    },
    {
      variant: "segmented",
      size: "lg",
      class: { root: "p-1", item: "h-8 px-4" },
    },
    { variant: "segmented", size: "xl", class: { item: "h-10 px-5" } },
    {
      variant: "chip",
      class: { root: "h-auto rounded-none p-0", item: "rounded-full" },
    },
  ],
  defaultVariants: { variant: "default", size: "default" },
});

export type ToggleGroupVariant = NonNullable<
  VariantProps<typeof toggleGroup>["variant"]
>;
export type ToggleGroupSize = NonNullable<
  VariantProps<typeof toggleGroup>["size"]
>;
