import type { RELATED_FOR_TYPES } from "~/constants/common.announcement";

export type AnnouncementCategory = (typeof RELATED_FOR_TYPES)[number];

export const CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  academics: "Academics",
  events: "Events",
  culturalEvents: "Cultural",
  techEvents: "Tech",
  workshops: "Workshops",
  bloodDonation: "Blood donation",
  others: "Other",
};

export const URGENCY_LABELS = {
  normal: "Normal",
  important: "Important",
  urgent: "Urgent",
} as const;

export const yearLabel = (y: number) =>
  ["1st", "2nd", "3rd", "4th", "5th"][y - 1] ?? `${y}th`;
