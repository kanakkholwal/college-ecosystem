"use client";

import {
	type CSSProperties,
	type KeyboardEvent as ReactKeyboardEvent,
	type MouseEvent as ReactMouseEvent,
	type ReactNode,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar/avatar";
import { cn } from "@/lib/cn";
import { useControllable } from "@/lib/use-controllable";
import { Popover, PopoverContent } from "@/components/ui/popover/popover";
import {
	EMPTY_MENTIONS,
	findTrigger,
	initials,
	insertMention,
	MENTION_CARD_CLOSE_MS,
	MENTION_CARD_OPEN_MS,
	type Mention,
	type MentionChannel,
	type MentionKind,
	type MentionPerson,
	type MentionTriggerConfig,
	type MentionValue,
	mentionAtCaret,
	mentionChip,
	mentionKey,
	mentionKeyAt,
	mentionTriggers,
	reconcileMentions,
	snapOutOfMentions,
	suggestMentions,
	syncMentions,
} from "./mention";
import {
	type MentionInputSize,
	type MentionInputVariant,
	mentionInput,
} from "./variants";

export type {
	Mention,
	MentionChannel,
	MentionInputSize,
	MentionInputVariant,
	MentionKind,
	MentionPerson,
	MentionTriggerConfig,
	MentionValue,
};

export interface MentionInputProps {
	value?: MentionValue;
	defaultValue?: MentionValue;
	onValueChange?: (value: MentionValue) => void;
	/** People offered after `@`; leave it out to turn person mentions off. */
	people?: MentionPerson[];
	/** Channels offered after `#`; leave it out to turn channel mentions off. */
	channels?: MentionChannel[];
	/** Any other trigger characters, e.g. `/` for commands; they follow `people` and `channels`. */
	triggers?: MentionTriggerConfig[];
	onMentionAdd?: (mention: Mention) => void;
	/** Called when a mention in the text is clicked; tokens show a pointer when set. */
	onMentionClick?: (
		mention: Mention,
		event: ReactMouseEvent<HTMLTextAreaElement>,
	) => void;
	/** Preview shown on hover, or while the caret rests against a mention. Leave it out for none. */
	renderMentionCard?: (mention: Mention) => ReactNode;
	/** With `submitOnEnter`, Enter submits and Shift+Enter adds a line. */
	onSubmit?: (value: MentionValue) => void;
	submitOnEnter?: boolean;
	placeholder?: string;
	minRows?: number;
	/** The field grows to this many rows, then scrolls. */
	maxRows?: number;
	/** Which side of the field the suggestions open on. */
	side?: "top" | "bottom";
	size?: MentionInputSize;
	variant?: MentionInputVariant;
	maxSuggestions?: number;
	disabled?: boolean;
	/** Submits the text with mentions as typed. */
	name?: string;
	"aria-label"?: string;
	className?: string;
}

/**
 * A textarea with `@` people and `#` channel mentions. Mentions are atomic: the caret steps
 * over them and one Backspace removes the whole token.
 */
export function MentionInput({
	value,
	defaultValue = EMPTY_MENTIONS,
	onValueChange,
	people,
	channels,
	triggers,
	onMentionAdd,
	onSubmit,
	submitOnEnter = false,
	placeholder,
	minRows = 2,
	maxRows = 8,
	side = "bottom",
	size = "default",
	variant = "field",
	maxSuggestions = 6,
	onMentionClick,
	renderMentionCard,
	disabled = false,
	name,
	"aria-label": ariaLabel = "Message",
	className,
}: MentionInputProps) {
	const [raw, commit] = useControllable(value, defaultValue, onValueChange);
	// Highlights follow the text: a value replaced from outside drops tokens no longer at their offsets.
	const current = syncMentions(raw);
	const [caret, setCaret] = useState<number | null>(null);
	const [active, setActive] = useState(0);
	const [dismissed, setDismissed] = useState<number | null>(null);
	const [hovered, setHovered] = useState<string>();
	const [card, setCard] = useState<{ key: string; via: "pointer" | "caret" } | null>(
		null,
	);
	const cardTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const cardId = `${useId()}-card`;
	const cardMention = card
		? current.mentions.find((m) => mentionKey(m) === card.key)
		: undefined;
	const areaRef = useRef<HTMLTextAreaElement>(null);
	const mirrorRef = useRef<HTMLDivElement>(null);
	const anchorRef = useRef<HTMLSpanElement>(null);
	const pendingCaret = useRef<number | null>(null);
	const lastCaret = useRef(0);
	const listId = useId();

	const allTriggers = mentionTriggers(people, channels, triggers);
	const trigger =
		caret === null
			? null
			: findTrigger(current.text, caret, current.mentions, allTriggers);
	const open = !!trigger && trigger.start !== dismissed;
	const suggestions = trigger ? suggestMentions(trigger, maxSuggestions) : [];
	const activeIndex = Math.min(active, Math.max(0, suggestions.length - 1));

	useLayoutEffect(() => {
		const area = areaRef.current;
		if (!area || pendingCaret.current === null) return;
		area.setSelectionRange(pendingCaret.current, pendingCaret.current);
		pendingCaret.current = null;
	});

	const choose = (index: number) => {
		const pick = suggestions[index];
		if (!pick || !trigger || caret === null) return;
		const result = insertMention(current, trigger, caret, pick);
		commit(result.value);
		pendingCaret.current = result.caret;
		setCaret(result.caret);
		setActive(0);
		onMentionAdd?.(result.mention);
	};
	const syncCaret = () => {
		const area = areaRef.current;
		if (!area) return;
		let start = snapOutOfMentions(area.selectionStart, current.mentions);
		let end = snapOutOfMentions(area.selectionEnd, current.mentions);
		if (start > end) [start, end] = [end, start];
		if (start !== area.selectionStart || end !== area.selectionEnd)
			area.setSelectionRange(start, end);
		lastCaret.current = area.selectionStart;
		setCaret(start === end ? start : null);
		if (!renderMentionCard) return;
		const near = start === end ? mentionAtCaret(start, current.mentions) : undefined;
		if (near) setCard({ key: mentionKey(near), via: "caret" });
		else if (card?.via === "caret") setCard(null);
	};
	// Hover interest opens after a pause and closes with room to move onto the card.
	const scheduleCard = (key: string | undefined) => {
		clearTimeout(cardTimer.current);
		if (!renderMentionCard || key === card?.key) return;
		cardTimer.current = setTimeout(
			() => setCard(key ? { key, via: "pointer" } : null),
			key ? MENTION_CARD_OPEN_MS : MENTION_CARD_CLOSE_MS,
		);
	};
	useEffect(() => () => clearTimeout(cardTimer.current), []);
	const keyAt = (event: { clientX: number; clientY: number }) =>
		mirrorRef.current
			? mentionKeyAt(mirrorRef.current, event.clientX, event.clientY)
			: undefined;

	const onKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
		const area = event.currentTarget;
		lastCaret.current = area.selectionStart;
		if (open && suggestions.length) {
			if (event.key === "ArrowDown" || event.key === "ArrowUp") {
				event.preventDefault();
				const step = event.key === "ArrowDown" ? 1 : -1;
				setActive((activeIndex + step + suggestions.length) % suggestions.length);
				return;
			}
			if (event.key === "Enter" || event.key === "Tab") {
				event.preventDefault();
				choose(activeIndex);
				return;
			}
		}
		if (card && !open && event.key === "Escape") {
			event.preventDefault();
			setCard(null);
			return;
		}
		if (open && event.key === "Escape") {
			event.preventDefault();
			setDismissed(trigger?.start ?? null);
			return;
		}
		const start = area.selectionStart;
		const end = area.selectionEnd;
		// One Backspace or Delete removes a whole mention.
		if (
			start === end &&
			!event.metaKey &&
			(event.key === "Backspace" || event.key === "Delete")
		) {
			const hit = current.mentions.find((m) =>
				event.key === "Backspace"
					? start > m.start && start <= m.end
					: start >= m.start && start < m.end,
			);
			if (hit) {
				event.preventDefault();
				commit({
					text: current.text.slice(0, hit.start) + current.text.slice(hit.end),
					mentions: current.mentions
						.filter((m) => m !== hit)
						.map((m) =>
							m.start > hit.start
								? {
										...m,
										start: m.start - (hit.end - hit.start),
										end: m.end - (hit.end - hit.start),
									}
								: m,
						),
				});
				pendingCaret.current = hit.start;
				setCaret(hit.start);
				return;
			}
		}
		if (
			submitOnEnter &&
			event.key === "Enter" &&
			!event.shiftKey &&
			// keyCode 229 catches Safari delivering compositionend before the confirming Enter.
			!event.nativeEvent.isComposing &&
			event.keyCode !== 229
		) {
			event.preventDefault();
			onSubmit?.(current);
		}
	};

	const s = mentionInput({ size, variant });
	const mirror: ReactNode[] = [];
	// A zero-width marker before the open trigger is the popover anchor, so the list follows the caret line.
	const plain = (from: number, to: number) => {
		const mark = open && trigger && trigger.start >= from && trigger.start < to;
		if (!mark || !trigger) {
			mirror.push(current.text.slice(from, to));
			return;
		}
		mirror.push(current.text.slice(from, trigger.start));
		mirror.push(<span key="anchor" ref={anchorRef} />);
		mirror.push(current.text.slice(trigger.start, to));
	};
	let at = 0;
	for (const m of current.mentions) {
		plain(at, m.start);
		mirror.push(
			<span
				key={mentionKey(m)}
				data-mention={mentionKey(m)}
				data-hovered={
					hovered === mentionKey(m) || card?.key === mentionKey(m) || undefined
				}
				className={s.chip()}
			>
				{current.text.slice(m.start, m.end)}
			</span>,
		);
		at = m.end;
	}
	plain(at, current.text.length);
	mirror.push(" ");
	const rows = { "--mi-min": minRows, "--mi-max": maxRows } as CSSProperties;
	const activeId =
		open && suggestions[activeIndex] ? `${listId}-${activeIndex}` : undefined;

	return (
		<div data-slot="mention-input" className={cn(s.root(), className)}>
			<div className={s.frame()} style={rows}>
				<div ref={mirrorRef} aria-hidden className={s.mirror()}>
					{mirror}
				</div>
				<textarea
					ref={areaRef}
					role="combobox"
					aria-label={ariaLabel}
					aria-expanded={open}
					aria-controls={open ? listId : undefined}
					aria-autocomplete="list"
					aria-activedescendant={activeId}
					aria-describedby={cardMention ? cardId : undefined}
					data-over-mention={(onMentionClick && hovered) || undefined}
					rows={minRows}
					disabled={disabled}
					placeholder={placeholder}
					value={current.text}
					className={s.area()}
					onChange={(event) => {
						const text = event.target.value;
						commit({
							text,
							mentions: reconcileMentions(current, text, lastCaret.current),
						});
						setCaret(
							event.target.selectionStart === event.target.selectionEnd
								? event.target.selectionStart
								: null,
						);
						lastCaret.current = event.target.selectionStart;
						setActive(0);
						setDismissed(null);
						setCard(null);
					}}
					onSelect={syncCaret}
					onKeyDown={onKeyDown}
					onBlur={() => {
						setCaret(null);
						if (card?.via === "caret") setCard(null);
					}}
					onPointerMove={(event) => {
						const key = keyAt(event);
						setHovered(key);
						scheduleCard(key);
					}}
					onPointerLeave={() => {
						setHovered(undefined);
						scheduleCard(undefined);
					}}
					onClick={(event) => {
						const key = keyAt(event);
						const mention = current.mentions.find((m) => mentionKey(m) === key);
						if (mention) onMentionClick?.(mention, event);
					}}
					onScroll={(event) => {
						if (mirrorRef.current)
							mirrorRef.current.scrollTop = event.currentTarget.scrollTop;
					}}
				/>
			</div>
			<Popover
				open={open}
				modal={false}
				onOpenChange={(next) => {
					if (!next) setDismissed(trigger?.start ?? null);
				}}
			>
				<PopoverContent
					anchor={anchorRef}
					side={side}
					align="start"
					sideOffset={6}
					initialFocus={false}
					finalFocus={false}
					id={listId}
					role="listbox"
					aria-label={trigger?.config.label ?? "Suggestions"}
					className={cn(
						s.list(),
						"max-h-[min(16rem,var(--available-height))] max-w-(--available-width)",
					)}
				>
					{suggestions.length === 0 && <div className={s.empty()}>No matches</div>}
					{suggestions.map((item, index) => (
						// biome-ignore lint/a11y/useKeyWithClickEvents: the textarea drives the list with aria-activedescendant
						<div
							key={`${item.char}${item.id}`}
							id={`${listId}-${index}`}
							role="option"
							tabIndex={-1}
							aria-selected={index === activeIndex}
							data-active={index === activeIndex}
							className={s.option()}
							onPointerDown={(event) => event.preventDefault()}
							onPointerMove={() => setActive(index)}
							onClick={() => choose(index)}
						>
							{trigger?.config.display === "avatar" ? (
								<Avatar size="sm" className={s.avatar()}>
									<AvatarFallback>{initials(item.label)}</AvatarFallback>
									{item.avatar && <AvatarImage src={item.avatar} alt="" />}
								</Avatar>
							) : (
								<span aria-hidden className={s.hash()}>
									{item.char}
								</span>
							)}
							<span className={s.text()}>
								<span className={s.label()}>{item.label}</span>
								{item.detail && <span className={s.detail()}>{item.detail}</span>}
							</span>
						</div>
					))}
				</PopoverContent>
			</Popover>
			{renderMentionCard ? (
				<Popover
					open={!!cardMention}
					modal={false}
					onOpenChange={(next) => {
						if (!next) setCard(null);
					}}
				>
					<PopoverContent
						anchor={() => (card ? mentionChip(mirrorRef.current, card.key) : null)}
						side="top"
						align="start"
						sideOffset={6}
						initialFocus={false}
						finalFocus={false}
						id={cardId}
						role="tooltip"
						size="sm"
						className={s.card()}
						onPointerEnter={() => clearTimeout(cardTimer.current)}
						onPointerLeave={() => scheduleCard(undefined)}
					>
						{cardMention ? renderMentionCard(cardMention) : null}
					</PopoverContent>
				</Popover>
			) : null}
			{name && <input type="hidden" name={name} value={current.text} />}
		</div>
	);
}
