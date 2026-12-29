"use client";

import { NavigationMenu as NavigationMenuPrimitive } from "@base-ui/react/navigation-menu";
import {
	type ComponentProps,
	createContext,
	type RefObject,
	useContext,
	useEffect,
	useRef,
} from "react";
import { cn } from "@/lib/cn";
import { hoverPill } from "@/lib/hover-pill";
import {
	type NavigationMenuLinkVariant,
	type NavigationMenuMotion,
	type NavigationMenuSize,
	type NavigationMenuVariant,
	navigationMenu,
	navigationMenuLink,
	navigationMenuTriggerStyle,
} from "./variants";

export type {
	NavigationMenuLinkVariant,
	NavigationMenuMotion,
	NavigationMenuSize,
	NavigationMenuVariant,
};
export { navigationMenuTriggerStyle };

const styles = navigationMenu();
type MenuStyle = { variant: NavigationMenuVariant; motion: NavigationMenuMotion };
// Decision (product): the panel anchors to the bar, not the open trigger, so it never jumps between triggers; matches the Svelte port.
const NavigationMenuBarContext = createContext<RefObject<HTMLUListElement | null> | null>(
	null,
);
const NavigationMenuStyleContext = createContext<MenuStyle>({
	variant: "default",
	motion: "flip",
});

export function NavigationMenu({
	align = "start",
	variant = "default",
	motion = "flip",
	className,
	children,
	...props
}: NavigationMenuPrimitive.Root.Props &
	Pick<NavigationMenuPrimitive.Positioner.Props, "align"> & {
		variant?: NavigationMenuVariant;
		motion?: NavigationMenuMotion;
	}) {
	const bar = useRef<HTMLUListElement>(null);
	return (
		<NavigationMenuBarContext.Provider value={bar}>
			<NavigationMenuStyleContext.Provider value={{ variant, motion }}>
				<NavigationMenuPrimitive.Root
					data-slot="navigation-menu"
					data-variant={variant}
					className={cn(styles.root(), className)}
					{...props}
				>
					{children}
					<NavigationMenuViewport
						anchor={bar}
						align={align}
						variant={variant}
						motion={motion}
					/>
				</NavigationMenuPrimitive.Root>
			</NavigationMenuStyleContext.Provider>
		</NavigationMenuBarContext.Provider>
	);
}

export function NavigationMenuList({
	className,
	children,
	...props
}: ComponentProps<typeof NavigationMenuPrimitive.List>) {
	const bar = useContext(NavigationMenuBarContext);
	const list = useRef<HTMLUListElement>(null);
	const pill = useRef<HTMLLIElement>(null);
	useEffect(() => {
		if (list.current && pill.current) return hoverPill(list.current, pill.current);
	}, []);
	return (
		<NavigationMenuPrimitive.List
			ref={(el) => {
				list.current = el;
				if (bar) bar.current = el;
			}}
			data-slot="navigation-menu-list"
			className={cn(styles.list(), className)}
			{...props}
		>
			<li
				ref={pill}
				aria-hidden
				data-slot="navigation-menu-pill"
				className={styles.pill()}
			/>
			{children}
		</NavigationMenuPrimitive.List>
	);
}

export function NavigationMenuItem({
	className,
	...props
}: ComponentProps<typeof NavigationMenuPrimitive.Item>) {
	return (
		<NavigationMenuPrimitive.Item
			data-slot="navigation-menu-item"
			className={cn(styles.item(), className)}
			{...props}
		/>
	);
}

export function NavigationMenuTrigger({
	className,
	children,
	size,
	...props
}: NavigationMenuPrimitive.Trigger.Props & { size?: NavigationMenuSize }) {
	return (
		<NavigationMenuPrimitive.Trigger
			data-slot="navigation-menu-trigger"
			className={cn(navigationMenuTriggerStyle({ size }), className)}
			{...props}
		>
			{children}
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
				className={styles.chevron()}
			>
				<path d="m8 9 4-4 4 4M16 15l-4 4-4-4" />
			</svg>
		</NavigationMenuPrimitive.Trigger>
	);
}

export function NavigationMenuContent({
	className,
	children,
	...props
}: NavigationMenuPrimitive.Content.Props) {
	const style = useContext(NavigationMenuStyleContext);
	const s = navigationMenu(style);
	return (
		<NavigationMenuPrimitive.Content
			data-slot="navigation-menu-content"
			// In flow, as shadcn's Base UI port: the popup sizes itself to the active content.
			className={cn("h-full w-auto", s.contentMotion(), s.content(), className)}
			{...props}
		>
			{/* One panel child, matching the Svelte port where the viewport measures the first child. */}
			<div data-slot="navigation-menu-panel" className="flex flex-col">
				{children}
			</div>
		</NavigationMenuPrimitive.Content>
	);
}

export function NavigationMenuBody({ className, ...props }: ComponentProps<"div">) {
	const style = useContext(NavigationMenuStyleContext);
	return (
		<div
			data-slot="navigation-menu-body"
			className={cn(navigationMenu(style).body(), className)}
			{...props}
		/>
	);
}

export function NavigationMenuFooter({ className, ...props }: ComponentProps<"div">) {
	const style = useContext(NavigationMenuStyleContext);
	return (
		<div
			data-slot="navigation-menu-footer"
			className={cn(navigationMenu(style).footer(), className)}
			{...props}
		/>
	);
}

/** A highlighted tile that leads a panel: NavigationMenuMedia on top, copy and a link below. */
export function NavigationMenuFeature({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			data-slot="navigation-menu-feature"
			className={cn(styles.feature(), className)}
			{...props}
		/>
	);
}

export function NavigationMenuMedia({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			data-slot="navigation-menu-media"
			className={cn(styles.media(), className)}
			{...props}
		/>
	);
}

/** A link or feature heading; a leading icon sits on the title line. */
export function NavigationMenuTitle({ className, ...props }: ComponentProps<"span">) {
	return (
		<span
			data-slot="navigation-menu-title"
			className={cn(styles.title(), className)}
			{...props}
		/>
	);
}

export function NavigationMenuDescription({
	className,
	...props
}: ComponentProps<"span">) {
	return (
		<span
			data-slot="navigation-menu-description"
			className={cn(styles.description(), className)}
			{...props}
		/>
	);
}

/** An inset, tinted cluster of links inside a panel, headed by NavigationMenuGroupLabel. */
export function NavigationMenuGroup({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			data-slot="navigation-menu-group"
			className={cn(styles.group(), className)}
			{...props}
		/>
	);
}

export function NavigationMenuGroupLabel({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			data-slot="navigation-menu-group-label"
			className={cn(styles.groupLabel(), className)}
			{...props}
		/>
	);
}

/** The shared panel: the Positioner slides it between triggers and the Popup resizes to the open content. */
export function NavigationMenuViewport({
	className,
	variant = "default",
	motion = "flip",
	side = "bottom",
	sideOffset = 8,
	align = "start",
	alignOffset = 0,
	...props
}: NavigationMenuPrimitive.Positioner.Props & {
	variant?: NavigationMenuVariant;
	motion?: NavigationMenuMotion;
}) {
	const s = navigationMenu({ variant, motion });
	return (
		<NavigationMenuPrimitive.Portal>
			<NavigationMenuPrimitive.Positioner
				side={side}
				sideOffset={sideOffset}
				align={align}
				alignOffset={alignOffset}
				className={cn(
					"isolate z-50 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width)",
					"transition-[top,left,right,bottom] duration-(--duration-slow) ease-(--ease-ui-out) data-instant:transition-none motion-reduce:transition-none",
					// A hover bridge over the gap, so moving down to the panel never closes it.
					"before:absolute before:inset-x-0 before:-top-2.5 before:h-2.5",
					className,
				)}
				{...props}
			>
				<NavigationMenuPrimitive.Popup
					data-slot="navigation-menu-viewport"
					// Width and height ease as the panel resizes between triggers.
					className={cn(
						s.viewport(),
						s.popupMotion(),
						"relative h-(--popup-height) w-(--popup-width) origin-(--transform-origin) outline-none",
						"transition-[width,height] duration-(--duration-slow) ease-(--ease-ui-out) motion-reduce:transition-none",
					)}
				>
					<NavigationMenuPrimitive.Viewport className="relative size-full overflow-hidden" />
				</NavigationMenuPrimitive.Popup>
			</NavigationMenuPrimitive.Positioner>
		</NavigationMenuPrimitive.Portal>
	);
}

export function NavigationMenuLink({
	className,
	variant,
	...props
}: NavigationMenuPrimitive.Link.Props & { variant?: NavigationMenuLinkVariant }) {
	return (
		<NavigationMenuPrimitive.Link
			data-slot="navigation-menu-link"
			className={cn(navigationMenuLink({ variant }), className)}
			{...props}
		/>
	);
}

export function NavigationMenuIndicator({
	className,
	...props
}: ComponentProps<typeof NavigationMenuPrimitive.Icon>) {
	return (
		<NavigationMenuPrimitive.Icon
			data-slot="navigation-menu-indicator"
			className={cn(styles.indicator(), className)}
			{...props}
		>
			<div className={styles.indicatorArrow()} />
		</NavigationMenuPrimitive.Icon>
	);
}
