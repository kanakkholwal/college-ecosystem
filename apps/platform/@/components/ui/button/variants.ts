import { tv, type VariantProps } from "tailwind-variants";

export const button = tv({
  base: [
    "relative inline-flex shrink-0 select-none items-center justify-center gap-2",
    "whitespace-nowrap border border-transparent font-medium text-sm",
    // Colour answers at once; the squish settles slower so it reads soft, not twitchy.
    "transition-[transform,scale,translate,background-color,border-color,color,box-shadow]",
    "[transition-duration:var(--duration-slow),var(--duration-slow),var(--duration-slow),var(--duration-instant),var(--duration-instant),var(--duration-instant),var(--duration-instant)] ease-[var(--ease-smooth)]",
    "active:scale-[var(--press-scale)]",
    "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50",
    "aria-busy:cursor-progress",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ],
  variants: {
    variant: {
      default:
        "text-primary-foreground [--fill-rest:var(--button-primary)] [--fill-hover:var(--button-primary-hover)] [--fill-active:var(--button-primary-active)]",
      // Soft tones are borderless tints; hover steps 8%, since a 5% step fell under notice.
      default_soft:
        "bg-primary/8 text-primary hover:bg-primary/16 hover:text-(--primary-hover) active:bg-primary/22",
      secondary:
        "bg-secondary text-secondary-foreground hover:bg-(--secondary-hover) active:bg-(--secondary-active)",
      // White with a hairline and a small drop; hover and press step the fill and edge together.
      outline: [
        "border-foreground/[0.1] bg-background shadow-(--button-shadow) dark:bg-card",
        "hover:border-foreground/[0.16] hover:bg-foreground/[0.03] active:border-foreground/[0.22] active:bg-foreground/[0.06]",
      ],
      ghost: "hover:bg-accent hover:text-accent-foreground",
      link: "text-primary underline-offset-4 hover:underline active:scale-100",
      destructive:
        "text-destructive-foreground [--fill-rest:var(--button-destructive)] [--fill-hover:var(--button-destructive-hover)] [--fill-active:var(--button-destructive-active)]",
      destructive_soft:
        "bg-destructive/10 text-destructive-strong hover:bg-destructive/18 active:bg-destructive/24",
      success:
        "text-success-foreground [--fill-rest:var(--button-success)] [--fill-hover:var(--button-success-hover)] [--fill-active:var(--button-success-active)]",
      success_soft:
        "bg-success/10 text-success-strong hover:bg-success/18 active:bg-success/24",
      warning:
        "text-warning-foreground [--fill-rest:var(--button-warning)] [--fill-hover:var(--button-warning-hover)] [--fill-active:var(--button-warning-active)]",
      warning_soft:
        "bg-warning/10 text-warning-strong hover:bg-warning/18 active:bg-warning/24",
      info: "text-info-foreground [--fill-rest:var(--button-info)] [--fill-hover:var(--button-info-hover)] [--fill-active:var(--button-info-active)]",
      info_soft:
        "bg-info/10 text-info-strong hover:bg-info/18 active:bg-info/24",
      // Raised surfaces: each tone sets --surface; the shared recipe below mixes the sheen,
      // edges, ring and shadow from it, so they follow the theme's accent.
      default_surface: "text-primary-foreground [--surface:var(--primary)]",
      secondary_surface: [
        "text-foreground",
        // Raised like the tone surfaces: a bottom bevel and a lifted drop. Dark builds from --card,
        // lit at the top, since the page colour made it read as `outline`.
        "[background:linear-gradient(var(--background),color-mix(in_oklab,var(--background)_94%,var(--foreground)))_padding-box,linear-gradient(color-mix(in_oklab,var(--foreground)_5%,var(--background)),color-mix(in_oklab,var(--foreground)_16%,var(--background)))_border-box]",
        "dark:[background:linear-gradient(color-mix(in_oklab,var(--card)_90%,var(--foreground)),var(--card))_padding-box,linear-gradient(color-mix(in_oklab,var(--foreground)_20%,var(--card)),color-mix(in_oklab,var(--foreground)_6%,var(--card)))_border-box]",
        "shadow-[0_0_0_1px_color-mix(in_oklab,var(--foreground)_8%,transparent),inset_0_-2px_0_0_color-mix(in_oklab,var(--foreground)_6%,transparent),0_1px_2px_0_rgb(0_0_0/0.08),0_4px_10px_-2px_rgb(0_0_0/0.1)]",
        "dark:shadow-[0_0_0_1px_rgb(0_0_0/0.5),inset_0_1px_0_0_rgb(255_255_255/0.06),0_1px_2px_0_rgb(0_0_0/0.4),0_4px_10px_-2px_rgb(0_0_0/0.5)]",
        "hover:brightness-[0.97] active:brightness-[0.94] dark:hover:brightness-[1.14] dark:active:brightness-[1.04]",
      ],
      destructive_surface:
        "text-destructive-foreground [--surface:var(--destructive)]",
      success_surface: "text-success-foreground [--surface:var(--success)]",
      warning_surface: "text-warning-foreground [--surface:var(--warning)]",
      info_surface: "text-info-foreground [--surface:var(--info)]",
      dark: "bg-foreground text-background hover:bg-foreground/90",
      // Always white, for dark or photo backdrops; the mirror of `dark`, which inverts with the theme.
      light:
        "bg-white text-black shadow-(--button-shadow) hover:bg-neutral-100 active:bg-neutral-200",
      raw: "h-auto rounded-none border-0 p-0 active:scale-100",
    },
    size: {
      // The control ladder (DESIGN.md): radius rides the size, about a quarter of the height. `roundness` overrides it.
      xs: "h-6 gap-1 rounded-sm px-2 text-xs active:scale-[var(--press-scale-sm)] [&_svg]:size-3",
      sm: "h-8 gap-1.5 rounded-md px-3 text-md active:scale-[var(--press-scale-sm)] [&_svg]:size-3.5",
      default: "h-9 gap-2 rounded-lg px-4 [&_svg]:size-4",
      lg: "h-10 gap-2 rounded-lg px-5 active:scale-[var(--press-scale-lg)] [&_svg]:size-4.5",
      xl: "h-12 gap-2.5 rounded-xl px-6 text-base active:scale-[var(--press-scale-lg)] [&_svg]:size-5",
      "icon-xs":
        "size-6 rounded-sm p-0 active:scale-[var(--press-scale-icon)] [&_svg]:size-3",
      "icon-sm":
        "size-8 rounded-md p-0 active:scale-[var(--press-scale-icon)] [&_svg]:size-3.5",
      icon: "size-9 rounded-lg p-0 [&_svg]:size-4",
      "icon-lg":
        "size-10 rounded-lg p-0 active:scale-[var(--press-scale-lg)] [&_svg]:size-4.5",
      "icon-xl":
        "size-12 rounded-xl p-0 active:scale-[var(--press-scale-lg)] [&_svg]:size-5",
    },
    /** `default` is the ladder radius (17 to 25% of the height), `soft` 35 to 40%, `full` a pill or circle. */
    roundness: { default: "", soft: "", full: "rounded-full" },
  },
  compoundVariants: [
    {
      // Gradients can't transition, so hover fades a second layer in over the rest one, then the rest
      // layer drops: two stacked rounded fills would make the anti-aliased edge read a pixel heavier.
      variant: ["default", "destructive", "success", "warning", "info"],
      class: [
        "isolate shadow-(--button-shadow)",
        "before:pointer-events-none before:absolute before:-inset-px before:-z-10 before:rounded-[inherit] before:bg-(image:--fill-rest) before:transition-opacity before:duration-0 before:content-['']",
        "after:pointer-events-none after:absolute after:-inset-px after:-z-10 after:rounded-[inherit] after:bg-(image:--fill-hover) after:opacity-0 after:transition-opacity after:duration-(--duration-fast) after:content-['']",
        "hover:before:opacity-0 hover:before:delay-(--duration-fast) hover:after:opacity-100 active:after:bg-(image:--fill-active)",
        "motion-reduce:before:transition-none motion-reduce:after:transition-none",
      ],
    },
    {
      // The raised key, distinct from the soft solids: a dark ring, lit top line, bottom bevel and a
      // tinted two-step drop, all from --surface. Hover darkens (lifting cost the white label AA); press sinks.
      variant: [
        "default_surface",
        "destructive_surface",
        "success_surface",
        "warning_surface",
        "info_surface",
      ],
      class: [
        "[background:linear-gradient(rgb(255_255_255/0.12),transparent_40%)_padding-box,linear-gradient(var(--surface),color-mix(in_oklab,var(--surface)_88%,black))_padding-box,linear-gradient(color-mix(in_oklab,var(--surface)_65%,white),color-mix(in_oklab,var(--surface)_75%,black))_border-box]",
        "shadow-[0_0_0_1px_color-mix(in_oklab,var(--surface)_70%,black),inset_0_1px_0_0_rgb(255_255_255/0.25),inset_0_-2px_0_0_color-mix(in_oklab,var(--surface)_80%,black),0_1px_2px_0_color-mix(in_oklab,color-mix(in_oklab,var(--surface)_50%,black)_24%,transparent),0_4px_10px_-2px_color-mix(in_oklab,color-mix(in_oklab,var(--surface)_55%,black)_30%,transparent)]",
        "hover:brightness-[0.95]",
        "active:brightness-[0.92] active:shadow-[0_0_0_1px_color-mix(in_oklab,var(--surface)_70%,black),inset_0_1px_3px_0_color-mix(in_oklab,var(--surface)_55%,black),0_1px_1px_0_color-mix(in_oklab,color-mix(in_oklab,var(--surface)_50%,black)_20%,transparent)]",
      ],
    },
    {
      variant: [
        "default_surface",
        "secondary_surface",
        "destructive_surface",
        "success_surface",
        "warning_surface",
        "info_surface",
      ],
      class:
        "transition-[transform,scale,translate,background-color,border-color,color,box-shadow,filter]",
    },
    // `soft` holds radius near 40% of the height at every step; an icon square shares its height's radius.
    { roundness: "soft", size: ["xs", "icon-xs"], class: "rounded-lg" },
    {
      roundness: "soft",
      size: ["sm", "default", "icon-sm", "icon"],
      class: "rounded-xl",
    },
    { roundness: "soft", size: ["lg", "icon-lg"], class: "rounded-2xl" },
    { roundness: "soft", size: ["xl", "icon-xl"], class: "rounded-3xl" },
    // Size classes merge after variant ones, so `raw` re-strips the box here.
    { variant: "raw", class: "h-auto rounded-none p-0" },
  ],
  defaultVariants: {
    variant: "default",
    size: "default",
    roundness: "default",
  },
});

/** Faces fill the button and inherit its justify, direction and gap. The hidden face leaves the
 * flow and is clipped across, so only what the button shows sizes it or adds scroll width. */
export const buttonFace = tv({
  slots: {
    wrap: "relative grid w-full min-w-0 grid-cols-[minmax(0,1fr)] overflow-x-clip gap-[inherit] [align-items:inherit] [flex-direction:inherit] [justify-content:inherit]",
    face: [
      "col-start-1 row-start-1 flex gap-[inherit] whitespace-nowrap [align-items:inherit] [flex-direction:inherit] [justify-content:inherit]",
      "transition-[opacity,transform,scale,translate,filter] duration-(--duration-base) ease-[var(--ease-ui-out)] motion-reduce:transition-none",
      "data-[on=false]:pointer-events-none data-[on=false]:absolute data-[on=false]:inset-0 data-[on=false]:translate-y-[3px] data-[on=false]:opacity-0 data-[on=false]:blur-[3px]",
    ],
  },
});

export type ButtonVariant = NonNullable<VariantProps<typeof button>["variant"]>;
export type ButtonSize = NonNullable<VariantProps<typeof button>["size"]>;
export type ButtonRoundness = NonNullable<
  VariantProps<typeof button>["roundness"]
>;

/** Square sizes show the spinner alone while loading; the label goes to assistive tech. */
export function isIconSize(size: ButtonSize | undefined): boolean {
  return size?.startsWith("icon") ?? false;
}
