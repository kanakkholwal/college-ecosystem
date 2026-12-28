import { tv, type VariantProps } from "tailwind-variants";

/** The control ladder from DESIGN.md: height, radius, text and icon per shadcn `size`. */
export const controlSize = tv({
  variants: {
    size: {
      xs: "h-6 rounded-sm text-xs [&_svg]:size-3",
      sm: "h-8 rounded-md text-md [&_svg]:size-3.5",
      default: "h-9 rounded-lg text-sm [&_svg]:size-4",
      lg: "h-10 rounded-lg text-sm [&_svg]:size-4.5",
      xl: "h-12 rounded-xl text-base [&_svg]:size-5",
    },
  },
  defaultVariants: { size: "default" },
});

export type ControlSize = NonNullable<VariantProps<typeof controlSize>["size"]>;

/** Where focus shows on a text field: `halo` is a 0.5px accent edge with a 2px glow, `edge` a crisp 1px edge. */
export const fieldFocus = tv({
  variants: {
    focus: {
      halo: "focus-visible:shadow-(--field-focus) aria-invalid:focus-visible:shadow-(--field-invalid-focus)",
      edge: "focus-visible:shadow-(--field-focus-edge) aria-invalid:focus-visible:shadow-(--field-invalid)",
      none: "",
    },
  },
  defaultVariants: { focus: "halo" },
});

/** One frame for every field: a 0.5px shadow hairline with a lift at rest, a firmer hairline on hover,
 * the focus treatment on keyboard or caret focus, destructive when invalid, a dimmed fill when disabled.
 * A trigger (Select, Combobox) is a soft fill with an edge only on keyboard focus and while open. */
export const fieldFrame = tv({
  base: [
    "border-0 bg-(--field) text-foreground shadow-(--field-shadow) outline-none",
    "transition-[color,background-color,box-shadow] duration-(--duration-fast) ease-(--ease-ui-out) motion-reduce:transition-none",
    "hover:shadow-(--field-shadow-hover) aria-invalid:shadow-(--field-invalid) aria-invalid:hover:shadow-(--field-invalid)",
    "disabled:cursor-not-allowed disabled:bg-foreground/[0.04] disabled:opacity-50 disabled:hover:shadow-(--field-shadow)",
  ],
  variants: {
    kind: {
      input: "",
      // Pickers read as a soft fill, not a second outlined field: the edge appears only on keyboard focus.
      trigger: [
        "bg-foreground/[0.05] shadow-none hover:bg-foreground/[0.08] hover:shadow-none",
        "focus-visible:shadow-(--field-focus-edge)",
        "data-[popup-open]:bg-foreground/[0.1] data-[state=open]:bg-foreground/[0.1]",
      ],
    },
    focus: { halo: "", edge: "", none: "" },
  },
  compoundVariants: [
    { kind: "input", focus: "halo", class: fieldFocus({ focus: "halo" }) },
    { kind: "input", focus: "edge", class: fieldFocus({ focus: "edge" }) },
  ],
  defaultVariants: { kind: "input", focus: "halo" },
});

/**
 * The frame of a composite field (addons, chips, steppers): one edge for the whole group,
 * driven by whichever descendant has focus, is invalid or is disabled.
 * `trigger` stays calm (no halo) and marks an open popup, as fieldFrame does.
 */
export const fieldGroup = tv({
  base: [
    "border-0 bg-[var(--field,var(--background))] text-foreground shadow-(--field-shadow) outline-none",
    "transition-[color,background-color,box-shadow] duration-(--duration-fast) ease-(--ease-ui-out) motion-reduce:transition-none",
    "hover:shadow-(--field-shadow-hover) has-[[aria-invalid=true]]:shadow-(--field-invalid) aria-invalid:shadow-(--field-invalid)",
    "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50 has-[textarea:disabled]:cursor-not-allowed has-[textarea:disabled]:opacity-50",
    "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  ],
  variants: {
    kind: {
      input:
        "has-[:focus-visible]:shadow-(--field-focus) has-[[aria-invalid=true]]:has-[:focus-visible]:shadow-(--field-invalid-focus)",
      trigger:
        "bg-foreground/[0.05] shadow-none hover:bg-foreground/[0.08] hover:shadow-none has-[:focus-visible]:shadow-(--field-focus-edge) has-[[data-popup-open]]:bg-foreground/[0.1] has-[[data-state=open]]:bg-foreground/[0.1]",
    },
  },
  defaultVariants: { kind: "input" },
});

/** iOS zooms the page into a focused field under 16px, so text entry reads 16px below `md`. */
export const fieldText = tv({
  variants: {
    size: {
      xs: "text-base md:text-xs",
      sm: "text-base md:text-md",
      default: "text-base md:text-sm",
      lg: "text-base md:text-sm",
      xl: "text-base",
    },
  },
  defaultVariants: { size: "default" },
});
