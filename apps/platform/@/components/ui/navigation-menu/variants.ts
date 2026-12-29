import { tv, type VariantProps } from "tailwind-variants";
import { popover } from "@/components/ui/popover/variants";

/** Trigger and top-level link look; shadcn's name, so shadcn blocks can import it. */
export const navigationMenuTriggerStyle = tv({
	base: [
		// py-0 and the clear fills: a top-level NavigationMenuLink merges this over its row look.
		"group/navigation-menu-trigger inline-flex w-max items-center justify-center rounded-full py-0 font-medium outline-none",
		"transition-[color,scale] [transition-duration:var(--duration-instant),var(--duration-slow)] ease-[var(--ease-out-quart)]",
		"hover:bg-transparent focus:bg-transparent focus-visible:ring-2 focus-visible:ring-ring active:scale-[var(--press-scale-sm)]",
		"disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none",
	],
	variants: {
		size: {
			sm: "h-8 px-3 text-md",
			default: "h-9 px-3.5 text-sm",
		},
	},
	defaultVariants: { size: "default" },
});

export type NavigationMenuSize = NonNullable<
	VariantProps<typeof navigationMenuTriggerStyle>["size"]
>;

/** The visual contract both ports share. */
export const navigationMenu = tv({
	slots: {
		// h-fit: a stretched root (grid or flex parent) hung the panel far below the trigger.
		root: "group/navigation-menu relative flex h-fit min-w-0 max-w-max items-center justify-center",
		list: "group relative flex flex-1 list-none items-center justify-center gap-1",
		// The hover and open fill: one pill glides between items instead of each tinting itself.
		pill: "pointer-events-none absolute top-0 left-0 bg-foreground/[0.06] opacity-0 transition-[translate,width,height,opacity] duration-(--duration-slow) ease-(--ease-ui-out) dark:bg-foreground/[0.08] motion-reduce:transition-none",
		item: "relative",
		chevron: "relative top-px ms-1 size-3 shrink-0 opacity-60",
		content:
			"p-2 has-data-[slot=navigation-menu-body]:p-0 **:data-[slot=navigation-menu-link]:focus:ring-0",
		// Base UI transitions by activation direction; bits-ui animates keyframes by data-motion.
		contentMotion: [
			"transition-[opacity,translate] duration-(--duration-slow) ease-(--ease-ui-out) motion-reduce:transition-none",
			"data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
			"data-[starting-style]:data-[activation-direction=left]:translate-x-[calc(var(--nav-menu-slide)*-1)] data-[starting-style]:data-[activation-direction=right]:translate-x-(--nav-menu-slide)",
			"data-[ending-style]:data-[activation-direction=left]:translate-x-(--nav-menu-slide) data-[ending-style]:data-[activation-direction=right]:translate-x-[calc(var(--nav-menu-slide)*-1)]",
			"data-[motion=from-start]:animate-[nav-menu-from-start_var(--duration-slow)_var(--ease-ui-out)] data-[motion=from-end]:animate-[nav-menu-from-end_var(--duration-slow)_var(--ease-ui-out)]",
			"data-[motion=to-start]:animate-[nav-menu-to-start_var(--duration-slow)_var(--ease-ui-out)_forwards] data-[motion=to-end]:animate-[nav-menu-to-end_var(--duration-slow)_var(--ease-ui-out)_forwards]",
		],
		popupMotion:
			"data-[side=bottom]:[--nav-menu-tilt-x:-20deg] data-[side=top]:[--nav-menu-tilt-x:20deg]",
		body: "p-2",
		footer:
			"flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-border/60 border-t px-4 py-3 text-sm",
		// Popover's own surface, so the panel and every popover look the same.
		viewport: [
			popover().surface(),
			"overflow-hidden [--navigation-menu-spacing:calc(1rem+2px)]",
		],
		// A highlighted tile that leads a panel: media on top, copy and a link at the foot.
		feature: [
			"relative isolate flex min-h-44 flex-col gap-0.5 overflow-hidden rounded-xl bg-foreground/[0.04] p-4",
			"before:absolute before:inset-0 before:-z-10 before:bg-[radial-gradient(var(--color-foreground)_1px,transparent_1px)] before:bg-[length:14px_14px] before:opacity-[0.07]",
			"before:[mask-image:linear-gradient(to_bottom_left,black,transparent_65%)]",
		],
		media:
			"mb-auto flex size-9 items-center justify-center rounded-lg bg-background text-foreground shadow-xs ring-1 ring-foreground/5 [&_svg]:size-4",
		// Compact popover rows: a 16px icon on the title line, text-sm title, text-xs description.
		title:
			"flex items-center gap-2 font-medium text-foreground text-sm [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground",
		description: "block text-pretty text-muted-foreground text-xs leading-snug",
		group: "flex flex-col rounded-xl bg-foreground/[0.04] p-1.5",
		groupLabel:
			"-mx-1.5 -mt-1.5 mb-1.5 border-border/60 border-b px-4 py-2 text-muted-foreground text-xs",
		indicator: "top-full z-10 flex h-1.5 items-end justify-center overflow-hidden",
		indicatorArrow:
			"relative top-[60%] size-2 rotate-45 rounded-tl-sm bg-border shadow-md",
	},
	variants: {
		variant: {
			default: {},
			// The rim lives on the content: the primitive sizes the viewport from it, so viewport padding is lost.
			framed: {
				viewport: ["rounded-2xl bg-card [--navigation-menu-spacing:calc(0.5rem+2px)]"],
				content: [
					"p-1 has-data-[slot=navigation-menu-body]:p-1",
					"not-has-data-[slot=navigation-menu-body]:*:rounded-[calc(var(--radius-2xl)-0.25rem)] not-has-data-[slot=navigation-menu-body]:*:bg-popover not-has-data-[slot=navigation-menu-body]:*:p-2",
				],
				body: "rounded-[calc(var(--radius-2xl)-0.25rem)] bg-popover",
				footer: "border-t-0 px-4 pt-3 pb-2",
			},
		},
		// Decision (product): `flip` tilts the panel in and nudges content 1rem (user, 2026-12-22); `crossfade` keeps the zoom and wide slide.
		motion: {
			flip: {
				contentMotion: "[--nav-menu-slide:1rem]",
				popupMotion: [
					"data-[open]:animate-[nav-menu-flip-in_var(--duration-slow)_var(--ease-ui-out),nav-menu-fade-in_var(--duration-fast)_var(--ease-ui-out)]",
					"data-[state=open]:animate-[nav-menu-flip-in_var(--duration-slow)_var(--ease-ui-out),nav-menu-fade-in_var(--duration-fast)_var(--ease-ui-out)]",
					"data-[closed]:animate-[nav-menu-flip-out_var(--duration-fast)_var(--ease-smooth)_forwards] data-[state=closed]:animate-[nav-menu-flip-out_var(--duration-fast)_var(--ease-smooth)_forwards]",
				],
			},
			crossfade: {
				contentMotion: "[--nav-menu-slide:13rem]",
				popupMotion: [
					"data-[open]:animate-[nav-menu-viewport-in_var(--duration-dropdown)_var(--ease-smooth)] data-[state=open]:animate-[nav-menu-viewport-in_var(--duration-dropdown)_var(--ease-smooth)]",
					"data-[closed]:animate-[nav-menu-viewport-out_var(--duration-exit)_var(--ease-smooth)_forwards] data-[state=closed]:animate-[nav-menu-viewport-out_var(--duration-exit)_var(--ease-smooth)_forwards]",
				],
			},
		},
	},
	defaultVariants: { variant: "default", motion: "flip" },
});

export type NavigationMenuVariant = NonNullable<
	VariantProps<typeof navigationMenu>["variant"]
>;
export type NavigationMenuMotion = NonNullable<
	VariantProps<typeof navigationMenu>["motion"]
>;

/** Panel links: a row with title and description, an accent call to action, or a quiet text link. */
export const navigationMenuLink = tv({
	base: [
		"outline-none transition-[color,background-color,scale] [transition-duration:var(--duration-instant),var(--duration-instant),var(--duration-slow)] ease-[var(--ease-out-quart)]",
		"focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
	],
	variants: {
		variant: {
			default: [
				"flex flex-col gap-0.5 rounded-lg px-2.5 py-2 text-md",
				"hover:bg-foreground/[0.06] focus:bg-foreground/[0.06] active:scale-[var(--press-scale-row)]",
				"data-[active]:bg-foreground/[0.06] aria-[current=page]:bg-foreground/[0.06]",
			],
			link: [
				"inline-flex items-center gap-1 self-start rounded-md font-medium text-primary text-sm hover:text-primary/85",
				"[&_svg]:size-4 [&_svg]:transition-transform [&_svg]:duration-(--duration-slow) [&_svg]:ease-(--ease-ui-out) hover:[&_svg]:translate-x-0.5 focus-visible:[&_svg]:translate-x-0.5",
			],
			ghost:
				"inline-flex items-center rounded-md text-muted-foreground text-sm hover:text-foreground focus-visible:text-foreground",
		},
	},
	defaultVariants: { variant: "default" },
});

export type NavigationMenuLinkVariant = NonNullable<
	VariantProps<typeof navigationMenuLink>["variant"]
>;
