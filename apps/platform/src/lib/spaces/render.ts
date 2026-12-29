import { toHtml } from "@docvia/markdown";

/**
 * Post and comment Markdown to HTML. docvia escapes raw HTML and drops unsafe URLs; Spaces are text
 * only, so images are removed, and links leave the site marked as user content.
 */
export function renderSpaceText(markdown: string): string {
  return toHtml(markdown)
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/<h[1-6]>/gi, "<p><strong>")
    .replace(/<\/h[1-6]>/gi, "</strong></p>")
    .replace(/<a /gi, '<a rel="nofollow ugc noopener" target="_blank" ');
}

export const excerpt = (markdown: string, max = 240) => {
  const plain = markdown
    .replace(/!\[[^\]]*]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > max ? `${plain.slice(0, max - 1).trimEnd()}…` : plain;
};
