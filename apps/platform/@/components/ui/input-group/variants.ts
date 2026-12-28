import { tv, type VariantProps } from "tailwind-variants";
import { fieldGroup, fieldText } from "@/lib/control";

export const inputGroup = tv({
  slots: {
    root: [
      "group/input-group relative flex w-full min-w-0 items-center",
      fieldGroup({ kind: "input" }),
      "has-[>textarea]:h-auto has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col",
      "has-[>[data-align=inline-start]]:[&>input]:pl-1.5 has-[>[data-align=inline-end]]:[&>input]:pr-1.5",
      "has-[>[data-align=block-start]]:[&>input]:pb-3 has-[>[data-align=block-end]]:[&>input]:pt-3",
    ],
    text: "flex items-center gap-2 text-muted-foreground [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none",
    // The group draws the one frame; each reset matches a fieldFrame variant so cn drops it.
    control: [
      "h-full min-w-0 flex-1 rounded-none border-0 text-[length:inherit] md:text-[length:inherit] bg-transparent",
      "shadow-none hover:shadow-none focus-visible:shadow-none aria-invalid:shadow-none aria-invalid:hover:shadow-none aria-invalid:focus-visible:shadow-none",
      "disabled:bg-transparent disabled:opacity-100 disabled:hover:shadow-none",
    ],
    textarea: "resize-none py-2.5",
    button: "flex items-center gap-2 shadow-none",
  },
  variants: {
    // The ladder's height, radius and text; the control inherits the text size from here.
    size: {
      sm: { root: ["h-8 rounded-md", fieldText({ size: "sm" })] },
      default: { root: ["h-9 rounded-lg", fieldText({ size: "default" })] },
      lg: { root: ["h-10 rounded-lg", fieldText({ size: "lg" })] },
      xl: { root: ["h-12 rounded-xl", fieldText({ size: "xl" })] },
    },
  },
  defaultVariants: { size: "default" },
});

export const inputGroupAddon = tv({
  base: [
    "flex h-auto shrink-0 cursor-text select-none items-center justify-center gap-2 py-1.5 font-medium text-muted-foreground",
    "group-data-[disabled=true]/input-group:opacity-50 [&>svg:not([class*='size-'])]:size-4",
  ],
  variants: {
    align: {
      "inline-start": "order-first pl-3 has-[>button]:-ml-1 has-[>kbd]:-ml-1",
      "inline-end": "order-last pr-3 has-[>button]:-mr-1 has-[>kbd]:-mr-1",
      "block-start": "order-first w-full justify-start px-3 pt-3",
      "block-end": "order-last w-full justify-start px-3 pb-3",
    },
  },
  defaultVariants: { align: "inline-start" },
});

export type InputGroupSize = NonNullable<
  VariantProps<typeof inputGroup>["size"]
>;
export type InputGroupAddonAlign = NonNullable<
  VariantProps<typeof inputGroupAddon>["align"]
>;

/** A click on an addon's padding focuses the group's control, as a label would. */
export function focusGroupControl(
  target: EventTarget | null,
  addon: HTMLElement
): void {
  if (target instanceof Element && target.closest("button")) return;
  addon.parentElement
    ?.querySelector<HTMLElement>("[data-slot=input-group-control]")
    ?.focus();
}
