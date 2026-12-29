import { useQueryClient } from "@tanstack/react-query";
import { CheckCheck, Plus } from "lucide-react";
import { BaseHeroSection } from "@/components/application/base-hero";
import {
  type AnnouncementCategory,
  CATEGORY_LABELS,
} from "@/components/application/notices/labels";
import { NoticeCard } from "@/components/application/notices/notice-card";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import {
  getNoticeViewerFn,
  listNoticesFn,
  markAllNoticesReadFn,
  type NoticeCard as Notice,
} from "~/actions/notice-board";
import { RELATED_FOR_TYPES } from "~/constants/common.announcement";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";

const DAY = 86_400_000;

// Pinned first, then by how recent: the order a physical board is read in.
function group(notices: Notice[]) {
  const now = Date.now();
  const sections: { title: string; items: Notice[] }[] = [
    { title: "Pinned", items: [] },
    { title: "Today", items: [] },
    { title: "This week", items: [] },
    { title: "Earlier", items: [] },
  ];
  for (const n of notices) {
    const age = now - new Date(n.createdAt).getTime();
    const index = n.pinned ? 0 : age < DAY ? 1 : age < 7 * DAY ? 2 : 3;
    sections[index].items.push(n);
  }
  return sections.filter((s) => s.items.length > 0);
}

const boardHref = (category?: string, unread?: boolean) => {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (unread) params.set("unread", "1");
  const q = params.toString();
  return `/notice-board${q ? `?${q}` : ""}`;
};

const chip = (active: boolean) =>
  cn(
    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-body outline-none transition-colors duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring",
    active
      ? "bg-foreground text-background"
      : "bg-muted/70 text-muted-foreground hover:text-foreground"
  );

export function NoticeBoard({
  category,
  unread,
}: {
  category?: string;
  unread: boolean;
}) {
  const viewer = useServerData(["notices/viewer"], () => getNoticeViewerFn());
  const { notices, unreadCount } = useServerData(
    ["notices/list", category ?? "", unread],
    () => listNoticesFn({ data: { category, unread } })
  );
  const queryClient = useQueryClient();

  const markAll = async () => {
    const result = await markAllNoticesReadFn();
    if (result.ok) {
      toast.success("All caught up");
      void queryClient.invalidateQueries({ queryKey: ["notices/list"] });
    } else toast.error(result.error);
  };

  return (
    <div className="mx-auto flex w-full max-w-(--max-app-width) flex-col gap-6 px-4 pb-12 md:px-6">
      <BaseHeroSection
        badge={unreadCount > 0 ? `${unreadCount} unread` : "You're up to date"}
        title="Notice board"
        description="Notices from faculty, wardens and your CR, filtered to your department, year and hostel."
      >
        {viewer.kind && (
          <ButtonLink href="/notice-board/new" variant="default">
            <Plus aria-hidden="true" />
            Post a notice
          </ButtonLink>
        )}
      </BaseHeroSection>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 @2xl:flex-row @2xl:items-center @2xl:justify-between">
        <nav
          aria-label="Filter notices"
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 @2xl:mx-0 @2xl:px-0"
        >
          <Link
            href={boardHref()}
            aria-current={!category && !unread ? "page" : undefined}
            className={chip(!category && !unread)}
          >
            All
          </Link>
          <Link
            href={boardHref(category, true)}
            aria-current={unread ? "page" : undefined}
            className={chip(unread)}
          >
            Unread
            {unreadCount > 0 && (
              <span className="tabular-nums opacity-70">{unreadCount}</span>
            )}
          </Link>
          {RELATED_FOR_TYPES.map((c) => (
            <Link
              key={c}
              href={boardHref(c, unread)}
              aria-current={category === c ? "page" : undefined}
              className={chip(category === c)}
            >
              {CATEGORY_LABELS[c as AnnouncementCategory]}
            </Link>
          ))}
        </nav>
        {unreadCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={markAll}
            className="shrink-0"
          >
            <CheckCheck aria-hidden="true" />
            Mark all read
          </Button>
        )}
      </div>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        {notices.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-3xl bg-card px-6 py-16 text-center">
            <p className="text-body-lg font-medium text-foreground">
              {unread ? "No unread notices" : "Nothing on the board"}
            </p>
            <p className="max-w-sm text-body text-muted-foreground">
              {unread
                ? "You've read everything meant for you."
                : "Notices for your department, year and hostel show up here."}
            </p>
          </div>
        ) : (
          group(notices).map((section) => (
            <section
              key={section.title}
              aria-label={section.title}
              className="flex flex-col gap-3"
            >
              <h2 className="text-caption font-medium uppercase tracking-wide text-muted-foreground">
                {section.title}
              </h2>
              {section.items.map((n) => (
                <NoticeCard key={n.id} notice={n} />
              ))}
            </section>
          ))
        )}
      </div>
    </div>
  );
}
