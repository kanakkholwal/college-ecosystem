import type { SignUpMethod } from "~/actions/dashboard.admin";
import { changeCase } from "~/utils/string";

const IST_DATE_TIME = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const IST_DATE = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export const istDateTime = (value: Date | string) =>
  `${IST_DATE_TIME.format(new Date(value))} IST`;

export function timeAgo(value: Date | string, now = Date.now()) {
  const minutes = Math.floor(
    Math.max(0, now - new Date(value).getTime()) / 60_000
  );
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return IST_DATE.format(new Date(value));
}

export const METHOD_LABEL: Record<SignUpMethod, string> = {
  google: "Google",
  password: "Password",
  imported: "Imported",
  other: "Other provider",
};

export const providerLabel = (providerId: string) =>
  providerId === "credential"
    ? "Password"
    : changeCase(providerId.replaceAll("-", " "), "title");
