import { type DirectiveRenderer, toHtml } from "@docvia/markdown";

const CALLOUT_TONES = {
  note: "bg-muted text-foreground",
  tip: "bg-primary/10 text-foreground",
  warning: "bg-amber-500/10 text-foreground",
  danger: "bg-destructive/10 text-foreground",
} as const;

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] ?? c
  );

/** `:::callout{type=tip title="Heads up"}` blocks. Attributes are author input, so they are escaped. */
const callout: DirectiveRenderer = ({ attributes, children }) => {
  const type = (attributes.type ?? "note") as keyof typeof CALLOUT_TONES;
  const tone = CALLOUT_TONES[type] ?? CALLOUT_TONES.note;
  const title = attributes.title
    ? `<p class="mb-1 font-medium">${escapeHtml(attributes.title)}</p>`
    : "";
  return `<aside role="note" class="not-prose my-6 rounded-xl px-5 py-4 text-body ${tone}">${title}<div class="[&>p:last-child]:mb-0 [&>p]:mb-2">${children}</div></aside>`;
};

/** Directives authors can use; the editor's help panel lists the same ones. */
export const ARTICLE_DIRECTIVES = ["callout"] as const;

const headingId = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .toLowerCase()
    .replace(/&[a-z#0-9]+;/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

/**
 * Article Markdown to HTML. Raw HTML stays escaped and unsafe URLs are dropped (docvia defaults).
 * The article title is the page h1, so content headings start at h2, and h2/h3 get anchor ids.
 */
export function renderArticle(markdown: string): string {
  const html = toHtml(markdown, { directiveComponents: { callout } })
    .replace(/<h1>/g, "<h2>")
    .replace(/<\/h1>/g, "</h2>");
  const seen = new Map<string, number>();
  return html.replace(/<(h[23])>([\s\S]*?)<\/\1>/g, (_, tag, inner) => {
    const base = headingId(inner) || "section";
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    const id = n ? `${base}-${n}` : base;
    return `<${tag} id="${id}">${inner}</${tag}>`;
  });
}

export type ArticleHeading = { id: string; text: string; level: 2 | 3 };

/** The h2/h3 outline of rendered article HTML, for the table of contents. */
export function articleHeadings(html: string): ArticleHeading[] {
  const pattern = /<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g;
  return Array.from(html.matchAll(pattern), (m) => ({
    level: m[1] === "2" ? 2 : 3,
    id: m[2],
    text: m[3]
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim(),
  }));
}
