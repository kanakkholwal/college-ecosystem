import { useQueryClient } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { ChevronLeft, Pencil, Pin, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  type AnnouncementCategory,
  CATEGORY_LABELS,
  URGENCY_LABELS,
} from "@/components/application/notices/labels";
import {
  audienceSummary,
  initials,
} from "@/components/application/notices/notice-card";
import { spaceProse } from "@/components/application/spaces/prose";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { RelativeTime } from "@/components/common/relative-time";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { deleteNoticeFn, getNoticeFn } from "~/actions/notice-board";
import { useServerData } from "~/lib/query";
import { Link, useRouter } from "~/lib/router";

export function NoticePage({ id }: { id: string }) {
  const notice = useServerData(["notices/detail", id], () =>
    getNoticeFn({ data: id })
  );
  const queryClient = useQueryClient();
  const { push } = useRouter();
  const [confirm, setConfirm] = useState(false);

  // Opening marks it read on the server; refresh the board's unread markers.
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: ["notices/list"] });
  }, [queryClient]);

  if (!notice) throw notFound();

  const remove = async () => {
    const result = await deleteNoticeFn({ data: notice.id });
    if (result.ok) {
      toast.success("Notice deleted");
      push("/notice-board");
    } else toast.error(result.error);
  };

  const until = new Date(notice.expiresAt);
  const daysLeft = Math.max(
    0,
    Math.ceil((until.getTime() - Date.now()) / 86_400_000)
  );
  const facts = [
    { label: "For", value: audienceSummary(notice.audience).join(" · ") },
    {
      label: "On the board until",
      value: until.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }),
      hint: daysLeft <= 1 ? "Last day" : `${daysLeft} days left`,
    },
    ...(notice.seenBy !== null
      ? [
          {
            label: "Seen by",
            value: `${notice.seenBy.toLocaleString("en-IN")} ${notice.seenBy === 1 ? "person" : "people"}`,
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 pt-6 pb-16 md:px-6">
      <Link
        href="/notice-board"
        className="inline-flex w-fit items-center gap-1 rounded-md text-body text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Notice board
      </Link>

      <article aria-labelledby="notice-title" className="flex flex-col gap-8">
        <header className="flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 text-caption">
              <span className="rounded-full bg-foreground/[0.06] px-2.5 py-0.5 font-medium text-foreground">
                {CATEGORY_LABELS[notice.category as AnnouncementCategory] ??
                  "Other"}
              </span>
              {notice.urgency !== "normal" && (
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 font-medium",
                    notice.urgency === "urgent"
                      ? "bg-destructive/10 text-destructive"
                      : "bg-warning/10 text-warning"
                  )}
                >
                  {URGENCY_LABELS[notice.urgency]}
                </span>
              )}
              {notice.pinned && (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Pin className="size-3.5" aria-hidden="true" />
                  Pinned
                </span>
              )}
            </div>
            <h1
              id="notice-title"
              className="text-balance text-heading font-semibold tracking-tight text-foreground"
            >
              {notice.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-card text-caption font-semibold text-foreground"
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
                Posted <RelativeTime date={notice.createdAt} />
              </p>
            </div>
            {notice.canManage && (
              <div className="flex gap-1">
                <ButtonLink
                  href={`/notice-board/${notice.id}/edit`}
                  variant="ghost"
                  size="sm"
                >
                  <Pencil aria-hidden="true" />
                  Edit
                </ButtonLink>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setConfirm(true)}
                >
                  <Trash2 aria-hidden="true" />
                  Delete
                </Button>
              </div>
            )}
          </div>

          <dl
            className={cn(
              "grid gap-px overflow-hidden rounded-2xl bg-border/60",
              facts.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"
            )}
          >
            {facts.map((f) => (
              <div
                key={f.label}
                className="flex flex-col gap-0.5 bg-card px-4 py-3"
              >
                <dt className="text-caption text-muted-foreground">
                  {f.label}
                </dt>
                <dd className="text-body font-medium text-foreground">
                  {f.value}
                  {"hint" in f && f.hint && (
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      · {f.hint}
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </header>

        <div
          className={cn(spaceProse, "max-w-[65ch]")}
          // Rendered by docvia on the server: raw HTML escaped, unsafe URLs dropped.
          // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitised renderer output
          dangerouslySetInnerHTML={{ __html: notice.html }}
        />
      </article>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Delete this notice?"
        description="It comes off the board for everyone straight away."
        consequences={["Read receipts for it are deleted too."]}
        irreversible
        confirmLabel="Delete notice"
        tone="destructive"
        onConfirm={remove}
      />
    </div>
  );
}
