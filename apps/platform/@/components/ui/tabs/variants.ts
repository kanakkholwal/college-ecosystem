import { tv, type VariantProps } from "tailwind-variants";

// The list is the control height in every variant; triggers fill it, inside any rim padding.
export const tabsFrame = tv({
  slots: {
    list: "relative inline-flex w-max items-stretch",
    trigger:
      "relative z-10 inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:pointer-events-none [&_svg]:shrink-0",
    // The sliding marker, measured from the active trigger.
    indicator:
      "pointer-events-none absolute left-0 transition-[transform,scale,translate,width,height] duration-(--duration-slow) ease-[var(--ease-drawer)] motion-reduce:transition-none",
  },
  variants: {
    variant: {
      // No track: unselected tabs are bare labels, the selected one is a filled pill.
      pill: {
        list: "gap-1",
        trigger: "rounded-full aria-selected:text-primary-foreground",
        indicator: "inset-y-0 rounded-full bg-primary",
      },
      // A pill-shaped track with a raised white pill for the selected tab.
      segment: {
        list: "gap-0.5 rounded-full bg-foreground/[0.06] p-1",
        trigger: "rounded-full aria-selected:text-foreground",
        indicator: "top-1 bottom-1 rounded-full bg-background shadow-surface",
      },
      underline: {
        list: "gap-1 border-border/60 border-b",
        trigger: "rounded-md aria-selected:text-foreground",
        indicator: "-bottom-px h-0.5 rounded-full bg-primary",
      },
      soft: {
        list: "gap-1",
        trigger: "aria-selected:text-foreground",
        indicator: "inset-y-0 bg-foreground/[0.06]",
      },
      outline: {
        list: "gap-1",
        trigger: "aria-selected:text-foreground",
        indicator: "inset-y-0 border border-border",
      },
      enclosed: {
        list: "gap-1 border-border/60 border-b",
        trigger: "aria-selected:text-foreground",
        indicator:
          "-bottom-px top-0 border border-border border-b-background bg-background",
      },
    },
    size: {
      sm: { list: "h-8", trigger: "gap-1.5 px-2.5 text-md [&_svg]:size-3.5" },
      default: { list: "h-9", trigger: "gap-2 px-3 text-sm [&_svg]:size-4" },
      lg: { list: "h-10", trigger: "gap-2 px-3.5 text-sm [&_svg]:size-4" },
      xl: { list: "h-12", trigger: "gap-2 px-4 text-base [&_svg]:size-4.5" },
    },
    // Vertical lists grow with their triggers; the marker follows on both axes.
    orientation: {
      horizontal: {},
      vertical: { list: "h-auto w-full flex-col", trigger: "justify-start" },
    },
    // A short hairline centred in the gap between neighbours, hidden beside the selected tab and after the last.
    divided: {
      true: {
        trigger: [
          "after:pointer-events-none after:absolute after:inset-y-[28%] after:-end-[2.5px] after:w-px after:bg-foreground/15 after:transition-opacity after:duration-(--duration-fast)",
          "last-of-type:after:hidden aria-selected:after:opacity-0 [&:has(+[aria-selected=true])]:after:opacity-0",
        ],
      },
      false: {},
    },
  },
  compoundVariants: [
    // Stacked, a full-round track turns into an oval: use the card radius, rows concentric inside it.
    // The marker's x comes from the trigger's offset, which already includes the rim padding.
    {
      variant: "segment",
      orientation: "vertical",
      class: {
        list: "rounded-2xl",
        trigger: "rounded-xl",
        indicator: "rounded-xl",
      },
    },
    {
      variant: "pill",
      orientation: "vertical",
      class: { trigger: "rounded-xl", indicator: "rounded-xl" },
    },
    // Stacked, the underline becomes a rail on the start edge; the marker draws its 2px bar there.
    {
      variant: "underline",
      orientation: "vertical",
      class: {
        list: "border-b-0 border-s",
        indicator:
          "h-auto bg-transparent before:absolute before:inset-y-1.5 before:-start-px before:w-0.5 before:rounded-full before:bg-primary",
      },
    },
    // Stacked, enclosed tabs open into a panel on the end side, covering the list's end edge by 1px.
    {
      variant: "enclosed",
      orientation: "vertical",
      class: {
        list: "border-b-0 border-e",
        indicator: "translate-x-px border-b-border border-e-background",
      },
    },
    // The segment rim is 2px narrower than the others' gap, so its dividers sit closer.
    {
      variant: "segment",
      divided: true,
      class: { trigger: "after:-end-[1.5px]" },
    },
    // Stacked triggers take the ladder height the horizontal list gives them by stretching.
    { orientation: "vertical", size: "sm", class: { trigger: "h-8" } },
    { orientation: "vertical", size: "default", class: { trigger: "h-9" } },
    { orientation: "vertical", size: "lg", class: { trigger: "h-10" } },
    { orientation: "vertical", size: "xl", class: { trigger: "h-12" } },
    // Small segments keep a slimmer rim so the trigger still has room; larger ones read more airy.
    {
      variant: "segment",
      size: "sm",
      class: { list: "p-0.5", indicator: "top-0.5 bottom-0.5" },
    },
    {
      variant: ["segment", "pill"],
      size: ["default", "lg"],
      class: { trigger: "px-4" },
    },
    { variant: ["segment", "pill"], size: "xl", class: { trigger: "px-5" } },
    // An edge between neighbours has no vertical form.
    {
      divided: true,
      orientation: "vertical",
      class: { trigger: "after:hidden" },
    },
    // Soft and outline triggers are controls themselves: the ladder radius.
    {
      variant: ["soft", "outline"],
      size: "sm",
      class: { trigger: "rounded-md", indicator: "rounded-md" },
    },
    {
      variant: ["soft", "outline"],
      size: ["default", "lg"],
      class: { trigger: "rounded-lg", indicator: "rounded-lg" },
    },
    {
      variant: ["soft", "outline"],
      size: "xl",
      class: { trigger: "rounded-xl", indicator: "rounded-xl" },
    },
    {
      variant: "enclosed",
      size: "sm",
      class: { trigger: "rounded-t-md", indicator: "rounded-t-md" },
    },
    {
      variant: "enclosed",
      size: ["default", "lg"],
      class: { trigger: "rounded-t-lg", indicator: "rounded-t-lg" },
    },
    {
      variant: "enclosed",
      size: "xl",
      class: { trigger: "rounded-t-xl", indicator: "rounded-t-xl" },
    },
    // Stacked enclosed tabs round on the start side instead of the top.
    {
      variant: "enclosed",
      orientation: "vertical",
      size: "sm",
      class: {
        trigger: "rounded-none rounded-s-md",
        indicator: "rounded-none rounded-s-md",
      },
    },
    {
      variant: "enclosed",
      orientation: "vertical",
      size: ["default", "lg"],
      class: {
        trigger: "rounded-none rounded-s-lg",
        indicator: "rounded-none rounded-s-lg",
      },
    },
    {
      variant: "enclosed",
      orientation: "vertical",
      size: "xl",
      class: {
        trigger: "rounded-none rounded-s-xl",
        indicator: "rounded-none rounded-s-xl",
      },
    },
  ],
  defaultVariants: {
    variant: "pill",
    size: "default",
    orientation: "horizontal",
    divided: false,
  },
});

export type TabsVariant = NonNullable<
  VariantProps<typeof tabsFrame>["variant"]
>;
export type TabsSize = NonNullable<VariantProps<typeof tabsFrame>["size"]>;
export type TabsOrientation = NonNullable<
  VariantProps<typeof tabsFrame>["orientation"]
>;
