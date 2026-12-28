import { History, TriangleAlert } from "lucide-react";
import { Suspense } from "react";
import {
  DataFrame,
  FRAME,
  FrameFooter,
  FrameState,
  OUTPASS_STATUS_META,
  TILE,
} from "@/components/application/hostel/ui";
import {
  WorkspaceHead,
  WorkspacePage,
} from "@/components/application/hostel/workspace";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { getOutpassQueue } from "~/actions/hostel.outpass";
import { OUTPASS_STATUS } from "~/constants/hostel.outpass";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";
import { QueueSkeleton } from "./loading";
import { OutpassQueue } from "./queue";

export default function OutpassRequestsPage({
  params,
}: {
  params: { moderator: string; slug: string };
}) {
  const { moderator, slug } = params;
  const base = `/${moderator}/h/${slug}`;

  return (
    <WorkspacePage>
      <WorkspaceHead
        title="Outpass requests"
        description="Approve or reject pending requests, oldest first. Decided passes move to the logs."
        actions={
          <ButtonLink href={`${base}/outpass-logs`} variant="outline">
            <History aria-hidden="true" />
            Open logs
          </ButtonLink>
        }
      />
      <Suspense fallback={<QueueSkeleton />}>
        <QueueSection slug={slug} base={base} />
      </Suspense>
    </WorkspacePage>
  );
}

function QueueSection({ slug, base }: { slug: string; base: string }) {
  const res = useServerData(["hostel-outpass-queue", slug], () =>
    getOutpassQueue(slug)
  );
  if (!res.ok) {
    return (
      <div className={FRAME}>
        <FrameState
          tone="error"
          icon={<TriangleAlert />}
          title="Outpass requests couldn't load"
          description="Refresh the page to try again."
        />
      </div>
    );
  }
  const { counts, pending } = res.data;

  return (
    <>
      <nav aria-label="Outpasses by status">
        <ul
          className={cn(
            FRAME,
            "grid grid-cols-2 gap-1 @xl:grid-cols-3 @4xl:grid-cols-5"
          )}
        >
          {OUTPASS_STATUS.map((status) => {
            const meta = OUTPASS_STATUS_META[status];
            const isQueue = status === "pending";
            return (
              <li key={status}>
                <Link
                  href={
                    isQueue ? "#queue" : `${base}/outpass-logs?status=${status}`
                  }
                  aria-current={isQueue ? "true" : undefined}
                  className={cn(
                    "flex h-full flex-col gap-1 rounded-xl px-4 py-3 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                    isQueue ? TILE : "hover:bg-background/60"
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-caption font-medium",
                      meta.tone
                    )}
                  >
                    <meta.Icon className="size-3.5" aria-hidden="true" />
                    {meta.label}
                  </span>
                  <span className="font-heading text-heading-sm font-medium tabular-nums text-foreground">
                    {counts[status].toLocaleString("en-IN")}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <DataFrame
        label="Pending outpass requests"
        className="scroll-mt-6"
        toolbar={
          <h3
            id="queue"
            className="px-2 py-1 text-body-lg font-medium text-foreground"
          >
            {counts.pending === 0
              ? "Nothing waiting"
              : `${counts.pending.toLocaleString("en-IN")} waiting for you`}
          </h3>
        }
      >
        <OutpassQueue items={pending} />
        {counts.pending > pending.length && (
          <FrameFooter>
            Showing the oldest {pending.length}. Clear these to load more.
          </FrameFooter>
        )}
      </DataFrame>
    </>
  );
}
