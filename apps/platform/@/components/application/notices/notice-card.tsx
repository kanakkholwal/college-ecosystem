import { Eye, Pin, Users } from "lucide-react";
import { RelativeTime } from "@/components/common/relative-time";
import { cn } from "@/lib/utils";
import type {
  NoticeCard as Notice,
  NoticeAudience,
} from "~/actions/notice-board";
import { Link } from "~/lib/router";
import {
  type AnnouncementCategory,
  CATEGORY_LABELS,
  URGENCY_LABELS,
  yearLabel,
} from "./labels";

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });

export function audienceSummary(a: NoticeAudience): string[] {
  const parts: string[] = [];
  if (a.departments.length)
    parts.push(
      a.departments.length > 2
        ? `${a.departments.length} departments`
        : a.departments.join(", ")
    );
  if (a.years.length) parts.push(`${a.years.map(yearLabel).join(", ")} year`);
  if (a.hostels.length) parts.push(a.hostels.map((h) => h.name).join(", "));
  if (a.roles.length)
    parts.push(a.roles.map((r) => r.replace(/_/g, " ")).join(", "));
  return parts.length ? parts : ["Everyone"];
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/** One notice: who posted it and when, what it says, then its category and who it reaches. */
export function NoticeCard({ notice }: { notice: Notice }) {
  const urgent = notice.urgency === "urgent";
  return (
    <article
      className={cn(
        "relative flex flex-col gap-4 rounded-2xl p-5 transition-colors duration-(--duration-fast)",
        urgent
          ? "bg-destructive/5 hover:bg-destructive/10 dark:bg-destructive/10"
          : "bg-card hover:bg-muted/70"
      )}
    >
      <header className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-background text-caption font-semibold text-foreground shadow-(--surface-shadow)"
        >
          {initials(notice.author.name) || "?"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-medium text-foreground">
            {notice.author.name}
            {notice.author.role && (
              <span className="font-normal text-muted-foreground">
                {" "}
                · {notice.author.role}
              </span>
            )}
          </p>
          <p className="text-caption text-muted-foreground">
            <RelativeTime date={notice.createdAt} /> · until{" "}
            {shortDate(notice.expiresAt)}
          </p>
        </div>
        {notice.unread ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-caption font-medium text-primary">
            <span
              className="size-2 rounded-full bg-primary"
              aria-hidden="true"
            />
            New
          </span>
        ) : (
          notice.pinned && (
            <Pin
              className="size-4 shrink-0 text-muted-foreground"
              aria-label="Pinned"
            />
          )
        )}
      </header>

      <div className="flex flex-col gap-1.5">
        <h3 className="text-pretty text-body-lg font-semibold text-foreground">
          <Link
            href={`/notice-board/${notice.id}`}
            className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {notice.title}
          </Link>
        </h3>
        {notice.excerpt && (
          <p className="line-clamp-2 text-pretty text-body text-muted-foreground">
            {notice.excerpt}
          </p>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-x-3 gap-y-2 text-caption">
        <span className="rounded-full bg-foreground/[0.06] px-2.5 py-0.5 font-medium text-foreground">
          {CATEGORY_LABELS[notice.category as AnnouncementCategory] ?? "Other"}
        </span>
        {notice.urgency !== "normal" && (
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 font-medium",
              urgent
                ? "bg-destructive/10 text-destructive"
                : "bg-warning/10 text-warning"
            )}
          >
            {URGENCY_LABELS[notice.urgency]}
          </span>
        )}
        {notice.pinned && notice.unread && (
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Pin className="size-3.5" aria-hidden="true" />
            Pinned
          </span>
        )}
        <span className="ml-auto inline-flex min-w-0 items-center gap-1 text-muted-foreground">
          <Users className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {audienceSummary(notice.audience).join(" · ")}
          </span>
        </span>
        {notice.seenBy !== null && (
          <span className="inline-flex items-center gap-1 tabular-nums text-muted-foreground">
            <Eye className="size-3.5" aria-hidden="true" />
            <span className="sr-only">Seen by</span>
            {notice.seenBy}
          </span>
        )}
      </footer>
    </article>
  );
}
