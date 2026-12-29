import { z } from "zod";
import { RELATED_FOR_TYPES } from "~/constants/common.announcement";
import { NOTICE_URGENCIES } from "~/db/schema/content";

export const NOTICE_EXPIRY_DAYS = [1, 3, 7, 14, 30] as const;

export const noticeInputSchema = z.object({
  title: z.string().trim().min(5, "Use at least 5 characters").max(140),
  content: z.string().trim().min(10, "Write at least a sentence").max(8000),
  relatedFor: z.enum(RELATED_FOR_TYPES),
  urgency: z.enum(NOTICE_URGENCIES),
  pinned: z.boolean(),
  expiresInDays: z.number().int().min(1).max(60),
  audienceDepartments: z.array(z.string()).max(20),
  audienceYears: z.array(z.number().int().min(1).max(5)).max(5),
  audienceHostels: z.array(z.string()).max(30),
  audienceRoles: z.array(z.string()).max(10),
});
export type NoticeInput = z.infer<typeof noticeInputSchema>;
