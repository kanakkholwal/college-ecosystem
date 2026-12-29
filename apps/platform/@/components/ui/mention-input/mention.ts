/** Who or what a trigger offers, e.g. "person"; any string. */
export type MentionKind = string;

export type MentionPerson = {
	id: string;
	name: string;
	/** One short line under the name, such as a job title. */
	role?: string;
	/** Portrait URL; initials show when it is missing. */
	avatar?: string;
};

export type MentionChannel = {
	id: string;
	name: string;
	description?: string;
};

/** One suggestion a trigger offers. */
export type MentionItem = {
	id: string;
	label: string;
	/** One short line under the label. */
	detail?: string;
	/** Portrait URL, for `display: "avatar"` triggers. */
	avatar?: string;
};

/** A character that opens suggestions, e.g. `{ char: "/", kind: "command", items }`. */
export type MentionTriggerConfig = {
	char: string;
	kind: MentionKind;
	items: MentionItem[];
	/** Names the suggestion list for assistive tech. */
	label?: string;
	/** Labels may hold one space, as names do. */
	spaces?: boolean;
	/** Rows lead with an avatar (initials fall back) or with the trigger character. */
	display?: "avatar" | "symbol";
};

/** A mention inside `text`; `start` and `end` are offsets around `char + label`. */
export type Mention = {
	kind: MentionKind;
	char: string;
	id: string;
	label: string;
	start: number;
	end: number;
};
export type MentionValue = { text: string; mentions: Mention[] };
export type MentionTrigger = {
	config: MentionTriggerConfig;
	start: number;
	query: string;
};
export type MentionSuggestion = MentionItem & { kind: MentionKind; char: string };

export const EMPTY_MENTIONS: MentionValue = { text: "", mentions: [] };
export const mentionText = (char: string, label: string) => `${char}${label}`;

/** The `people` shorthand: `@` with avatars and two-word names. */
export const peopleTrigger = (people: MentionPerson[]): MentionTriggerConfig => ({
	char: "@",
	kind: "person",
	label: "People",
	spaces: true,
	display: "avatar",
	items: people.map((p) => ({
		id: p.id,
		label: p.name,
		detail: p.role,
		avatar: p.avatar,
	})),
});

/** The `channels` shorthand: `#` with one-word names. */
export const channelTrigger = (channels: MentionChannel[]): MentionTriggerConfig => ({
	char: "#",
	kind: "channel",
	label: "Channels",
	items: channels.map((c) => ({ id: c.id, label: c.name, detail: c.description })),
});

/** `people` and `channels` first, then any custom triggers. */
export function mentionTriggers(
	people: MentionPerson[] | undefined,
	channels: MentionChannel[] | undefined,
	custom: MentionTriggerConfig[] = [],
): MentionTriggerConfig[] {
	return [
		...(people ? [peopleTrigger(people)] : []),
		...(channels ? [channelTrigger(channels)] : []),
		...custom,
	];
}

/** Drops any mention whose token no longer sits at its offsets, e.g. after the text was replaced from outside. */
export function syncMentions(value: MentionValue): MentionValue {
	const mentions = value.mentions.filter(
		(m) => value.text.slice(m.start, m.end) === mentionText(m.char, m.label),
	);
	return mentions.length === value.mentions.length
		? value
		: { text: value.text, mentions };
}

/** Storage-friendly text: `<@id>`, `<#id>` and so on by default. */
export function serializeMentions(
	value: MentionValue,
	format: (mention: Mention) => string = (mention) => `<${mention.char}${mention.id}>`,
) {
	let out = "";
	let at = 0;
	for (const mention of [...value.mentions].sort((a, b) => a.start - b.start)) {
		out += value.text.slice(at, mention.start) + format(mention);
		at = mention.end;
	}
	return out + value.text.slice(at);
}

/** Moves mentions along with an edit and drops any it touched; `hint` is the caret before the edit. */
export function reconcileMentions(
	previous: MentionValue,
	text: string,
	hint: number,
): Mention[] {
	const a = previous.text;
	let prefix = 0;
	const maxPrefix = Math.min(a.length, text.length, Math.max(0, hint));
	while (prefix < maxPrefix && a[prefix] === text[prefix]) prefix++;
	let suffix = 0;
	while (
		suffix < a.length - prefix &&
		suffix < text.length - prefix &&
		a[a.length - 1 - suffix] === text[text.length - 1 - suffix]
	)
		suffix++;
	const oldEnd = a.length - suffix;
	const delta = text.length - a.length;
	return previous.mentions
		.flatMap((mention) => {
			if (mention.end <= prefix) return [mention];
			if (mention.start >= oldEnd)
				return [{ ...mention, start: mention.start + delta, end: mention.end + delta }];
			return [];
		})
		.filter(
			(mention) =>
				text.slice(mention.start, mention.end) ===
				mentionText(mention.char, mention.label),
		);
}

/** The open trigger before the caret, if the text since it can still be a label. */
export function findTrigger(
	text: string,
	caret: number,
	mentions: Mention[],
	triggers: MentionTriggerConfig[],
): MentionTrigger | null {
	const chars = triggers.map((t) => t.char).join("");
	for (let index = caret - 1; index >= 0 && index >= caret - 48; index--) {
		const char = text[index];
		if (char === "\n") return null;
		const config = triggers.find((t) => t.char === char);
		if (!config) continue;
		if (index > 0 && !/[\s([{"']/.test(text[index - 1] ?? "")) return null;
		if (mentions.some((mention) => index >= mention.start && index < mention.end))
			return null;
		const query = text.slice(index + 1, caret);
		if ([...query].some((c) => chars.includes(c))) return null;
		const shape = config.spaces ? /^\S*( \S*)?$/ : /^\S*$/;
		return shape.test(query) ? { config, start: index, query } : null;
	}
	return null;
}

function score(label: string, extra: string, query: string) {
	const name = label.toLowerCase();
	if (!query) return 1;
	if (name.startsWith(query)) return 4;
	if (name.split(/[\s\-_.]+/).some((word) => word.startsWith(query))) return 3;
	if (name.includes(query)) return 2;
	return extra.toLowerCase().includes(query) ? 1 : 0;
}

/** The open trigger's items matching its query, best first. */
export function suggestMentions(
	trigger: MentionTrigger,
	limit: number,
): MentionSuggestion[] {
	const query = trigger.query.toLowerCase();
	const { kind, char } = trigger.config;
	return trigger.config.items
		.map((item, order) => ({
			item,
			order,
			rank: score(item.label, item.detail ?? "", query),
		}))
		.filter((entry) => entry.rank > 0)
		.sort((a, b) => b.rank - a.rank || a.order - b.order)
		.slice(0, limit)
		.map((entry) => ({ ...entry.item, kind, char }));
}

/** Replaces the trigger with a mention and a trailing space. */
export function insertMention(
	value: MentionValue,
	trigger: MentionTrigger,
	caret: number,
	pick: MentionSuggestion,
) {
	const token = mentionText(pick.char, pick.label);
	const text = `${value.text.slice(0, trigger.start)}${token} ${value.text.slice(caret)}`;
	const shift = token.length + 1 - (caret - trigger.start);
	const mention: Mention = {
		kind: pick.kind,
		char: pick.char,
		id: pick.id,
		label: pick.label,
		start: trigger.start,
		end: trigger.start + token.length,
	};
	const mentions = [
		...value.mentions
			.filter((m) => m.end <= trigger.start || m.start >= caret)
			.map((m) =>
				m.start >= caret ? { ...m, start: m.start + shift, end: m.end + shift } : m,
			),
		mention,
	].sort((a, b) => a.start - b.start);
	return { value: { text, mentions }, caret: mention.end + 1, mention };
}

/** A caret or selection edge never lands inside a mention: it steps to the nearer end. */
export function snapOutOfMentions(position: number, mentions: Mention[]) {
	const hit = mentions.find((m) => position > m.start && position < m.end);
	if (!hit) return position;
	return position - hit.start < hit.end - position ? hit.start : hit.end;
}

export const initials = (name: string) =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase())
		.join("");

/** Stable per token while its offsets hold; the mirror chip carries it as `data-mention`. */
export const mentionKey = (m: Mention) => `${m.kind}:${m.id}:${m.start}`;

/** The key of the chip under a point. Chips sit in the mirror behind the textarea, so hit-test their boxes. */
export function mentionKeyAt(mirror: HTMLElement, x: number, y: number) {
	for (const chip of mirror.querySelectorAll<HTMLElement>("[data-mention]")) {
		for (const box of chip.getClientRects())
			if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)
				return chip.dataset.mention;
	}
	return undefined;
}

export const mentionChip = (mirror: HTMLElement | null | undefined, key: string) =>
	mirror?.querySelector<HTMLElement>(`[data-mention="${CSS.escape(key)}"]`) ?? null;

/** The mention the caret rests against, so keyboard users get the same preview as a hover. */
export const mentionAtCaret = (caret: number | null, mentions: Mention[]) =>
	caret === null ? undefined : mentions.find((m) => caret === m.start || caret === m.end);

// Interest delays, matching HoverCard: open after a deliberate pause, close with room to reach the card.
export const MENTION_CARD_OPEN_MS = 300;
export const MENTION_CARD_CLOSE_MS = 150;
