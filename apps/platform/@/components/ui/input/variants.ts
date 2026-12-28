import { tv, type VariantProps } from "tailwind-variants";
import { controlSize, fieldFocus, fieldFrame, fieldText } from "@/lib/control";

export const input = tv({
  base: [
    fieldFrame({ focus: "none" }),
    "w-full min-w-0 placeholder:text-muted-foreground",
  ],
  variants: {
    size: {
      sm: [controlSize({ size: "sm" }), fieldText({ size: "sm" }), "px-2.5"],
      default: [
        controlSize({ size: "default" }),
        fieldText({ size: "default" }),
        "px-3",
      ],
      lg: [controlSize({ size: "lg" }), fieldText({ size: "lg" }), "px-3.5"],
      xl: [controlSize({ size: "xl" }), fieldText({ size: "xl" }), "px-4"],
    },
    /** `ring` (default): focus is the accent edge plus a soft halo; `outline`: a crisp 2px edge. */
    variant: {
      outline: fieldFocus({ focus: "edge" }),
      ring: fieldFocus({ focus: "halo" }),
    },
  },
  defaultVariants: { size: "default", variant: "ring" },
});

export type InputSize = NonNullable<VariantProps<typeof input>["size"]>;
export type InputVariant = NonNullable<VariantProps<typeof input>["variant"]>;
