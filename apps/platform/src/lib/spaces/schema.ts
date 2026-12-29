import { z } from "zod";

// Roll numbers like 21dec026: blocked in anonymous text so a confession can't name a student.
const ROLL_NUMBER = /\b\d{2}[a-z]{2,4}\d{3}\b/i;

export const SPACE_SORTS = ["hot", "new", "top"] as const;
export type SpaceSort = (typeof SPACE_SORTS)[number];

export const aliasSchema = z
  .string()
  .trim()
  .min(3, "Use at least 3 characters")
  .max(24, "Use at most 24 characters")
  .regex(/^[a-zA-Z0-9_]+$/, "Letters, numbers and underscores only")
  .refine((v) => !ROLL_NUMBER.test(v), "An alias can't be a roll number");

export const spacePostInputSchema = z
  .object({
    spaceId: z.string().min(1),
    title: z.string().trim().min(4, "Add a title of at least 4 characters").max(140),
    body: z.string().trim().max(5000, "Keep it under 5,000 characters"),
    identity: z.enum(["alias", "anonymous"]),
    kind: z.enum(["text", "poll"]),
    pollOptions: z.array(z.string().trim().min(1).max(80)).max(8).optional(),
    pollMultiple: z.boolean().optional(),
    pollHours: z.number().int().min(1).max(24 * 14).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "poll" && (v.pollOptions?.length ?? 0) < 2) {
      ctx.addIssue({ code: "custom", path: ["pollOptions"], message: "Add at least 2 options" });
    }
    if (v.identity === "anonymous" && ROLL_NUMBER.test(`${v.title} ${v.body}`)) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: "Anonymous posts can't include roll numbers",
      });
    }
  });
export type SpacePostInput = z.infer<typeof spacePostInputSchema>;

export const spaceCommentInputSchema = z
  .object({
    postId: z.string().min(1),
    parentId: z.string().min(1).nullable(),
    body: z.string().trim().min(1, "Write something first").max(2000),
    identity: z.enum(["alias", "anonymous"]),
  })
  .superRefine((v, ctx) => {
    if (v.identity === "anonymous" && ROLL_NUMBER.test(v.body)) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: "Anonymous comments can't include roll numbers",
      });
    }
  });
export type SpaceCommentInput = z.infer<typeof spaceCommentInputSchema>;

export const spaceInputSchema = z.object({
  name: z.string().trim().min(2).max(40),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes"),
  description: z.string().trim().min(4).max(160),
  allowAnonymous: z.boolean(),
});
export type SpaceInput = z.infer<typeof spaceInputSchema>;
