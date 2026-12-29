"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  CalendarX,
  MoreHorizontal,
  Pin,
  PinOff,
  Plus,
  Trash2,
} from "lucide-react";
import { Suspense, useState } from "react";
import { BarList } from "@/components/application/dashboard/bar-list";
import {
  DashboardHeader,
  DashboardSection,
} from "@/components/application/dashboard/primitives";
import { CATEGORY_LABELS } from "@/components/application/notices/labels";
import {
  KpiCard,
  KpiGrid,
  KpiGridSkeleton,
} from "@/components/application/stats-card";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { RelativeTime } from "@/components/common/relative-time";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import {
  type AdminNotice,
  adminNoticeActionFn,
  type NoticeAdminAction,
  noticeInsightsFn,
} from "~/actions/community-insights";
import { deleteNoticeFn } from "~/actions/notice-board";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";
import { InsightMetric } from "../insight-metric";

const KEY = ["admin/notices"];
const categoryLabel = (c: string) =>
  CATEGORY_LABELS[c as keyof typeof CATEGORY_LABELS] ?? c;

export default function AdminNoticesPage() {
  return (
    <div className="@container flex w-full flex-col gap-8">
      <DashboardHeader
        title="Notice board"
        context="Reach and reads for every notice, including expired ones. Pin, extend or take down any notice here."
        actions={
          <ButtonLink href="/notice-board/new">
            <Plus aria-hidden="true" />
            New notice
          </ButtonLink>
        }
      />
      <Suspense fallback={<KpiGridSkeleton />}>
        <Insights />
      </Suspense>
    </div>
  );
}

function Insights() {
  const data = useServerData(KEY, () => noticeInsightsFn());
  return (
    <>
      <KpiGrid label="Notice board numbers">
        <KpiCard label="Live now" value={data.live} hint="Not yet expired" />
        <InsightMetric label="Posted" metric={data.posted} />
        <InsightMetric label="Opens" metric={data.reads} />
        <KpiCard
          label="Readers per notice"
          value={data.avgReaders}
          hint="Average, notices from the last 30 days"
        />
      </KpiGrid>

      <div className="grid gap-4 @3xl:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-2xl bg-card p-5">
          <h3 className="text-body font-medium text-foreground">
            By category, 90 days
          </h3>
          <BarList
            empty="No notices in the last 90 days"
            items={data.byCategory.map((c) => ({
              key: c.category,
              label: categoryLabel(c.category),
              value: c.n,
            }))}
          />
        </div>
        <div className="flex flex-col gap-3 rounded-2xl bg-card p-5">
          <h3 className="text-body font-medium text-foreground">
            Who posts, 90 days
          </h3>
          <BarList
            empty="No notices in the last 90 days"
            items={data.byRole.map((r) => ({
              key: r.role,
              label: r.role,
              value: r.n,
            }))}
          />
        </div>
      </div>

      <DashboardSection
        id="all-notices"
        title="All notices"
        description="The latest 100, newest first."
      >
        {data.notices.length === 0 ? (
          <p className="text-body text-muted-foreground">No notices yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.notices.map((n) => (
              <NoticeRow key={n.id} notice={n} />
            ))}
          </ul>
        )}
      </DashboardSection>
    </>
  );
}

const DONE: Record<NoticeAdminAction, string> = {
  pin: "Pinned to the top of the board",
  unpin: "Unpinned",
  expire: "Taken down",
  extend: "Extended by 7 days",
};

function NoticeRow({ notice: n }: { notice: AdminNotice }) {
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });

  const act = async (action: NoticeAdminAction) => {
    const result = await adminNoticeActionFn({ data: { id: n.id, action } });
    if (!result.ok) return toast.error(result.error);
    toast.success(DONE[action]);
    refresh();
  };
  const remove = async () => {
    const result = await deleteNoticeFn({ data: n.id });
    if (!result.ok) return toast.error(result.error);
    toast.success("Notice deleted");
    refresh();
  };

  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-2xl bg-card p-4",
        !n.live && "opacity-60"
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-body font-medium text-foreground">
          {n.pinned && (
            <Pin className="size-3.5 shrink-0" aria-label="Pinned" />
          )}
          {n.live ? (
            <Link
              href={`/notice-board/${n.id}`}
              className="truncate hover:underline"
            >
              {n.title}
            </Link>
          ) : (
            <span className="truncate">{n.title}</span>
          )}
        </p>
        <p className="truncate text-caption text-muted-foreground">
          {categoryLabel(n.category)} · {n.author}
          {n.role ? ` (${n.role})` : ""} · <RelativeTime date={n.createdAt} />
          {" · "}
          {n.live ? "expires " : "expired "}
          <RelativeTime date={n.expiresAt} />
          {n.targeted ? " · targeted" : " · everyone"}
        </p>
      </div>
      <p className="shrink-0 text-right">
        <span className="block text-body font-medium tabular-nums text-foreground">
          {n.reads.toLocaleString("en-IN")}
        </span>
        <span className="block text-caption text-muted-foreground">
          {n.reads === 1 ? "reader" : "readers"}
        </span>
      </p>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${n.title}`}
            />
          }
        >
          <MoreHorizontal aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {n.live && (
            <DropdownMenuItem onClick={() => act(n.pinned ? "unpin" : "pin")}>
              {n.pinned ? (
                <PinOff aria-hidden="true" />
              ) : (
                <Pin aria-hidden="true" />
              )}
              {n.pinned ? "Unpin" : "Pin to top"}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => act("extend")}>
            <CalendarClock aria-hidden="true" />
            {n.live ? "Extend by 7 days" : "Bring back for 7 days"}
          </DropdownMenuItem>
          {n.live && (
            <DropdownMenuItem onClick={() => act("expire")}>
              <CalendarX aria-hidden="true" />
              Take down now
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => setConfirmDelete(true)}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 aria-hidden="true" />
            Delete notice
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this notice?"
        description="Taking it down keeps the record; deleting removes it for good."
        consequences={["Its read history goes with it."]}
        irreversible
        confirmLabel="Delete notice"
        tone="destructive"
        onConfirm={remove}
      />
    </li>
  );
}
