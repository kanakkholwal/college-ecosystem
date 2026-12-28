import { tv, type VariantProps } from "tailwind-variants";
import { controlSize, fieldFrame } from "@/lib/control";

export const combobox = tv({
  slots: {
    trigger: [
      fieldFrame({ kind: "trigger" }),
      // Unlike Select, the chevron is a child, not absolute: label left, chevron at the end.
      "inline-flex w-full items-center justify-between font-normal",
    ],
    // As wide as its trigger: Base UI sets --anchor-width, bits-ui --bits-popover-anchor-width.
    content:
      "w-[var(--anchor-width,var(--bits-popover-anchor-width))] overflow-hidden rounded-(--menu-radius) p-0",
    // Rows follow Select's menu ladder; the search row sits flush with them, its icon over their text.
    list: [
      "rounded-none border-none bg-transparent shadow-none [&_[data-slot=command-separator]]:my-1",
      "[&_[data-slot=command-input-wrapper]]:mx-0 [&_[data-slot=command-input-wrapper]]:mt-0 [&_[data-slot=command-input-wrapper]]:mb-1 [&_[data-slot=command-input]]:h-full [&_[data-slot=command-input]]:text-base",
      "[&_[data-slot=command-item]]:gap-2.5 [&_[data-slot=command-item]]:text-foreground [&_[data-slot=command-item]]:active:scale-[var(--press-scale-row)]",
      "[&_[data-slot=command-item]]:transition-[background-color,scale] [&_[data-slot=command-item]]:duration-(--duration-slow) [&_[data-slot=command-item]]:ease-(--ease-out-quart) motion-reduce:[&_[data-slot=command-item]]:transition-none",
    ],
  },
  variants: {
    size: {
      sm: {
        trigger: [controlSize({ size: "sm" }), "gap-1.5 px-2.5"],
        list: [
          "p-1 [&_[data-slot=command-list]]:max-h-64 [&_[data-slot=command-empty]]:text-xs",
          "[&_[data-slot=command-input-wrapper]]:h-7 [&_[data-slot=command-input-wrapper]]:rounded-sm [&_[data-slot=command-input-wrapper]]:px-2 md:[&_[data-slot=command-input]]:text-xs",
          "[&_[data-slot=command-item]]:rounded-sm [&_[data-slot=command-item]]:px-2 [&_[data-slot=command-item]]:py-1.5 [&_[data-slot=command-item]]:text-xs",
        ],
      },
      default: {
        trigger: [controlSize({ size: "default" }), "gap-2 px-3"],
        list: [
          "p-1 [&_[data-slot=command-list]]:max-h-72 [&_[data-slot=command-empty]]:text-sm",
          "[&_[data-slot=command-input-wrapper]]:h-8 [&_[data-slot=command-input-wrapper]]:rounded-md [&_[data-slot=command-input-wrapper]]:px-2 md:[&_[data-slot=command-input]]:text-md",
          "[&_[data-slot=command-item]]:rounded-md [&_[data-slot=command-item]]:px-2 [&_[data-slot=command-item]]:py-1.5 [&_[data-slot=command-item]]:text-md",
        ],
      },
      lg: {
        trigger: [controlSize({ size: "lg" }), "gap-2 px-3.5 [&_svg]:size-4"],
        list: [
          "p-1.5 [&_[data-slot=command-list]]:max-h-80 [&_[data-slot=command-empty]]:text-sm",
          "[&_[data-slot=command-input-wrapper]]:h-9 [&_[data-slot=command-input-wrapper]]:rounded-md [&_[data-slot=command-input-wrapper]]:px-3 md:[&_[data-slot=command-input]]:text-sm",
          "[&_[data-slot=command-item]]:rounded-md [&_[data-slot=command-item]]:px-3 [&_[data-slot=command-item]]:py-2 [&_[data-slot=command-item]]:text-sm",
        ],
      },
      xl: {
        trigger: [controlSize({ size: "xl" }), "gap-2.5 px-4 [&_svg]:size-4.5"],
        list: [
          "p-1.5 [&_[data-slot=command-list]]:max-h-96 [&_[data-slot=command-empty]]:text-base",
          "[&_[data-slot=command-input-wrapper]]:h-10 [&_[data-slot=command-input-wrapper]]:rounded-lg [&_[data-slot=command-input-wrapper]]:px-3",
          "[&_[data-slot=command-item]]:rounded-lg [&_[data-slot=command-item]]:px-3 [&_[data-slot=command-item]]:py-2.5 [&_[data-slot=command-item]]:text-base",
        ],
      },
    },
  },
  defaultVariants: { size: "default" },
});

export type ComboboxSize = NonNullable<VariantProps<typeof combobox>["size"]>;
