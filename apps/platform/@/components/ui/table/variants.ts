import { tv, type VariantProps } from "tailwind-variants";

export const table = tv({
  slots: {
    container: "relative w-full overflow-x-auto",
    root: "w-full caption-bottom text-sm",
    header: "",
    body: "",
    footer: "font-medium text-muted-foreground",
    row: "transition-colors",
    head: "text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0",
    cell: "align-middle text-foreground tabular-nums [&:has([role=checkbox])]:pr-0",
    caption: "mt-4 text-sm text-muted-foreground",
  },
  variants: {
    variant: {
      default: {
        // Decision (product): no outer or header border; the header is a surface step, rows keep a soft hairline.
        container: "rounded-xl",
        root: "border-collapse",
        header: "bg-card [&_tr]:border-0",
        body: "[&_tr:last-child]:border-0",
        footer: "bg-card [&>tr]:last:border-b-0",
        row: "border-border/60 border-b hover:bg-accent data-[state=selected]:bg-primary/[0.04]",
      },
      // The header sits on a card rim around a rounded inset body, and
      // hairlines split the columns. Separate borders, so cells can round the body corners.
      framed: {
        container: "rounded-2xl bg-card px-1 pb-1",
        root: "border-separate border-spacing-0",
        head: "relative text-xs after:absolute after:end-0 after:top-1/2 after:h-4 after:w-px after:-translate-y-1/2 after:bg-border last:after:hidden",
        body: [
          "[&>tr>td]:bg-background [&>tr:not(:last-child)>td]:border-border [&>tr:not(:last-child)>td]:border-b",
          "[&>tr:first-child>td:first-child]:rounded-tl-xl [&>tr:first-child>td:last-child]:rounded-tr-xl",
          "[&>tr:last-child>td:first-child]:rounded-bl-xl [&>tr:last-child>td:last-child]:rounded-br-xl",
        ],
        footer: "[&>tr>td]:pt-2",
        row: "[&>td]:transition-colors hover:[&>td]:bg-card data-[state=selected]:[&>td]:bg-primary/[0.04]",
      },
    },
    bordered: { true: {}, false: {} },
    density: {
      comfortable: { head: "px-3 py-2", cell: "px-3 py-2" },
      compact: { head: "px-3 py-1.5", cell: "px-3 py-1" },
    },
  },
  // Decision (product): borderless by default; `bordered` adds the classic grid edge on the default variant.
  compoundVariants: [
    {
      variant: "default",
      bordered: true,
      class: {
        container: "border border-border",
        header: "[&_tr]:border-border/60 [&_tr]:border-b",
        footer: "border-border/60 border-t",
      },
    },
  ],
  defaultVariants: {
    variant: "default",
    density: "comfortable",
    bordered: false,
  },
});

export type TableVariant = NonNullable<VariantProps<typeof table>["variant"]>;
export type TableDensity = NonNullable<VariantProps<typeof table>["density"]>;
