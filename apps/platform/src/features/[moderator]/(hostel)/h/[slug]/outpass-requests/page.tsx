import { Tickets } from "lucide-react";
import { Link } from "~/lib/router";
import { Suspense } from "react";
import { SectionError } from "@/components/application/dashboard/primitives";
import { OUTPASS_STATUS_META } from "@/components/application/hostel/ui";
import { HeaderBar } from "@/components/common/header-bar";
import { ButtonLink } from "@/components/utils/link";
import { getOutpassQueue } from "~/actions/hostel.outpass";
import { OUTPASS_STATUS } from "~/constants/hostel.outpass";
import { QueueSkeleton } from "./loading";
import { OutpassQueue } from "./queue";
import { useServerData } from "~/lib/query";

export default function OutpassRequestsPage({
  params,
}: {
  params: { moderator: string; slug: string };
}) {
  const { moderator, slug } = params;
  const base = `/${moderator}/h/${slug}`;

  return (
    <div className="@container flex flex-col gap-6">
      <HeaderBar
        Icon={Tickets}
        titleNode="Outpass requests"
        descriptionNode="Approve or reject pending requests, oldest first. Decided passes move to the logs."
        actionNode={
          <ButtonLink href={`${base}/outpass-logs`} variant="outline">
            Open logs
          </ButtonLink>
        }
      />
      <Suspense fallback={<QueueSkeleton />}>
        <QueueSection slug={slug} base={base} />
      </Suspense>
    </div>
  );
}

function QueueSection({ slug, base }: { slug: string; base: string }) {
  const res = useServerData(
    ["outpass-requests/page/QueueSection", slug, base],
    () => getOutpassQueue(slug)
  );
  if (!res.ok) return <SectionError what="Outpass requests" />;
  const { counts, pending } = res.data;

  return (
    <>
      <nav aria-label="Outpasses by status">
        <ul className="flex flex-wrap gap-2">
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
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-card px-3 text-body outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-[current]:bg-primary/10"
                >
                  <meta.Icon
                    className={`size-4 ${meta.tone}`}
                    aria-hidden="true"
                  />
                  <span className="text-foreground">{meta.label}</span>
                  <span className="font-medium tabular-nums text-foreground">
                    {counts[status].toLocaleString("en-IN")}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <section
        id="queue"
        aria-labelledby="queue-heading"
        className="flex flex-col gap-3"
      >
        <h2
          id="queue-heading"
          className="text-subheading font-medium text-foreground"
        >
          {counts.pending === 0
            ? "Nothing waiting"
            : `${counts.pending.toLocaleString("en-IN")} waiting for you`}
        </h2>
        {counts.pending > pending.length && (
          <p className="text-body text-muted-foreground">
            Showing the oldest {pending.length}. Clear these to load more.
          </p>
        )}
        <OutpassQueue items={pending} />
      </section>
    </>
  );
}
