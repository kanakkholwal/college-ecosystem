import { z } from "zod";

export const ARTICLE_STATUSES = ["draft", "published"] as const;
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// AdSense and search both reward substance; a published article needs at least this many words.
export const MIN_PUBLISHED_WORDS = 150;

export const countWords = (markdown: string) =>
  markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`~\-[\]()!|:]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;

/** Minutes at roughly 200 words a minute, never under one. */
export const readingMinutes = (markdown: string) =>
  Math.max(1, Math.round(countWords(markdown) / 200));

export function slugify(title: string) {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const articleInputSchema = z
  .object({
    title: z.string().trim().min(8, "At least 8 characters").max(120),
    slug: z
      .string()
      .trim()
      .min(3, "At least 3 characters")
      .max(100)
      .regex(SLUG, "Lowercase letters, numbers and single hyphens only"),
    description: z
      .string()
      .trim()
      .min(50, "At least 50 characters: search engines show it under the title")
      .max(200, "Keep it under 200 characters"),
    content: z.string().min(1, "Write the article").max(100_000),
    coverImage: z
      .string()
      .trim()
      .url("A full https:// image URL")
      .optional()
      .or(z.literal("")),
    tags: z.array(z.string().trim().min(1).max(30)).max(8, "Up to 8 tags"),
    status: z.enum(ARTICLE_STATUSES),
  })
  .superRefine((value, ctx) => {
    if (
      value.status === "published" &&
      countWords(value.content) < MIN_PUBLISHED_WORDS
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["content"],
        message: `Published articles need at least ${MIN_PUBLISHED_WORDS} words`,
      });
    }
  });

export type ArticleInput = z.infer<typeof articleInputSchema>;
