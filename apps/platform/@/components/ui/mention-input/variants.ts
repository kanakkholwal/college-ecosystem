import { tv, type VariantProps } from "tailwind-variants";

// A mirror under the textarea draws each mention's chip behind the real text, so the field
// stays a plain textarea for typing, selection and form submission.
export const mentionInput = tv({
	slots: {
		root: "relative w-full",
		frame: "grid w-full outline-none *:col-start-1 *:row-start-1",
		mirror: [
			"pointer-events-none invisible overflow-hidden whitespace-pre-wrap break-words px-(--mi-px) py-(--mi-py) [&_[data-mention]]:visible",
			"min-h-[calc(var(--mi-min)*1lh+2*var(--mi-py))] max-h-[calc(var(--mi-max)*1lh+2*var(--mi-py))]",
		],
		chip: "rounded-sm bg-primary/12 text-transparent transition-colors duration-(--duration-fast) [box-decoration-break:clone] data-[hovered]:bg-primary/22",
		card: "w-64 p-3",
		area: "data-[over-mention]:cursor-pointer max-h-[calc(var(--mi-max)*1lh+2*var(--mi-py))] resize-none overflow-y-auto bg-transparent px-(--mi-px) py-(--mi-py) outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
		// Placement, flipping and edge shifting come from the Popover positioner.
		list: "w-60 gap-0 overflow-y-auto rounded-(--menu-radius) p-1",
		option:
			"flex cursor-default select-none items-center gap-2.5 rounded-md px-2 py-1.5 text-md leading-5 data-[active=true]:bg-foreground/[0.06]",
		avatar: "size-6 shrink-0 text-2xs",
		text: "grid min-w-0",
		label: "truncate font-medium text-foreground leading-5",
		detail: "truncate text-muted-foreground text-xs leading-4",
		hash: "grid size-6 shrink-0 place-items-center rounded-md bg-foreground/[0.06] font-medium text-muted-foreground text-2xs",
		empty: "px-2 py-1.5 text-md text-muted-foreground",
	},
	variants: {
		// `ghost` drops the field frame, for a host surface that already draws one.
		variant: {
			field: {
				frame: [
					"rounded-lg bg-(--field) shadow-(--field-shadow)",
					"transition-[border-color,box-shadow] duration-(--duration-fast) hover:bg-[color-mix(in_oklab,var(--field)_97%,var(--foreground))]",
					"has-[textarea:focus-visible]:shadow-(--field-focus)",
				],
			},
			ghost: {},
		},
		size: {
			sm: { frame: "text-xs [--mi-px:--spacing(2.5)] [--mi-py:--spacing(1.5)]" },
			default: { frame: "text-sm [--mi-px:--spacing(3)] [--mi-py:--spacing(2)]" },
			lg: { frame: "text-base [--mi-px:--spacing(3.5)] [--mi-py:--spacing(2.5)]" },
		},
	},
	defaultVariants: { variant: "field", size: "default" },
});

export type MentionInputSize = NonNullable<VariantProps<typeof mentionInput>["size"]>;
export type MentionInputVariant = NonNullable<
	VariantProps<typeof mentionInput>["variant"]
>;
