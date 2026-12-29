import { tv, type VariantProps } from "tailwind-variants";

export const ctaSection = tv({
	slots: {
		// data-inview drives the closing choreography: points tick in, then the primary arrow nudges once.
		root: "group/cta @container/cta w-full bg-background text-foreground",
		wrap: "mx-auto w-full max-w-280 px-4 py-10 @xl/cta:px-8 @xl/cta:py-16",
		panel: "",
		copy: "grid gap-4",
		title:
			"max-w-[18ch] text-balance font-semibold text-3xl tracking-tight @3xl/cta:text-4xl",
		description:
			"max-w-136 text-pretty text-base text-muted-foreground leading-relaxed @xl/cta:text-lg",
		actions:
			"mt-4 flex w-full flex-col gap-3 @xl/cta:w-auto @xl/cta:flex-row @xl/cta:flex-wrap",
		action: "group/cta-action w-full @xl/cta:w-auto",
		arrow: [
			"transition-transform duration-(--duration-fast) group-hover/cta-action:translate-x-0.5 motion-reduce:transition-none",
			"group-data-[inview=true]/cta:motion-safe:animate-[cta-section-nudge_560ms_var(--ease-ui-out)_420ms]",
		],
		// An email capture in place of the actions: the field grows, the button keeps its width.
		form: "mt-4 flex w-full max-w-md flex-col gap-2 @xl/cta:flex-row [&_[data-slot=input]]:min-w-0 @xl/cta:[&_[data-slot=input]]:flex-1 [&_button]:shrink-0",
		note: "mt-3 inline-flex flex-wrap items-center justify-center gap-3 text-muted-foreground text-sm",
		// Each point waits 70ms on the one before; the arrow waits 420ms, past the fourth.
		points: [
			"mt-2 grid gap-2",
			"[&>li:nth-child(2)]:[--cta-delay:70ms] [&>li:nth-child(3)]:[--cta-delay:140ms] [&>li:nth-child(4)]:[--cta-delay:210ms] [&>li:nth-child(5)]:[--cta-delay:280ms]",
		],
		point: [
			"flex items-center gap-3 text-muted-foreground text-sm [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-success",
			"transition-[opacity,translate] delay-(--cta-delay,0ms) duration-(--duration-slow) ease-(--ease-ui-out) group-data-[inview=false]/cta:translate-y-1 group-data-[inview=false]/cta:opacity-0",
			"[&_path]:[stroke-dasharray:1] [&_path]:transition-[stroke-dashoffset] [&_path]:delay-[calc(var(--cta-delay,0ms)+120ms)] [&_path]:duration-(--duration-slow) [&_path]:ease-(--ease-ui-out) group-data-[inview=false]/cta:[&_path]:[stroke-dashoffset:1]",
			"motion-reduce:transition-none motion-reduce:[&_path]:transition-none",
		],
		stage: "grid min-h-80 place-items-center rounded-2xl bg-card p-5 @xl/cta:p-8",
		// The banner folds its own row closed on dismiss, so the page below rises instead of jumping.
		collapse:
			"grid grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-(--duration-collapse) ease-(--ease-out-quad) data-[open=false]:grid-rows-[0fr] data-[open=false]:opacity-0 motion-reduce:transition-none",
		collapseInner: "min-h-0 overflow-hidden",
		banner:
			"flex flex-col items-start gap-4 rounded-2xl bg-card p-4 @xl/cta:flex-row @xl/cta:items-center @xl/cta:justify-between @xl/cta:py-2.5 @xl/cta:pr-2.5 @xl/cta:pl-5",
		bannerText:
			"flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm leading-relaxed",
		bannerTitle: "font-medium",
		bannerDescription: "text-muted-foreground",
		bannerActions:
			"flex w-full shrink-0 items-center justify-between gap-1 @xl/cta:w-auto",
	},
	variants: {
		variant: {
			centered: {
				panel:
					"grid justify-items-center gap-4 rounded-2xl bg-card px-5 py-16 text-center @xl/cta:px-8 @xl/cta:py-24",
				points: "flex flex-wrap justify-center gap-x-6 gap-y-2",
				copy: "justify-items-center",
				actions: "@xl/cta:justify-center",
				form: "mx-auto",
			},
			split: {
				panel: "grid items-center gap-10 @3xl/cta:grid-cols-2 @3xl/cta:gap-16",
				copy: "justify-items-start",
				wrap: "@xl/cta:py-24",
			},
			banner: { wrap: "py-4 @xl/cta:py-6", form: "mt-0 @xl/cta:max-w-sm" },
		},
	},
	defaultVariants: { variant: "centered" },
});

export type CtaSectionVariant = NonNullable<VariantProps<typeof ctaSection>["variant"]>;
