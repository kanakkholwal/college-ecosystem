import { BarList } from "@/components/application/dashboard/bar-list";
import { DashboardSection } from "@/components/application/dashboard/primitives";
import { KpiCard, KpiGrid } from "@/components/application/stats-card";
import { spacesInsightsFn } from "~/actions/community-insights";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";
import { InsightMetric } from "../insight-metric";

export function SpacesInsights() {
  const data = useServerData(["admin/spaces/insights"], () =>
    spacesInsightsFn()
  );
  const total = data.identity.alias + data.identity.anonymous;
  const anonShare = total
    ? Math.round((data.identity.anonymous / total) * 100)
    : null;
  return (
    <DashboardSection
      id="spaces-insights"
      title="Activity"
      description="Counts include hidden posts and comments, so moderation doesn't skew the trend."
    >
      <KpiGrid label="Spaces activity">
        <InsightMetric label="Posts" metric={data.posts} />
        <InsightMetric label="Comments" metric={data.comments} />
        <InsightMetric label="Votes" metric={data.votes} />
        <KpiCard
          label="Active people"
          value={data.activePeople}
          hint={
            anonShare === null
              ? "Posted or commented, last 7 days"
              : `Last 7 days · ${anonShare}% anonymous over 30 days`
          }
        />
      </KpiGrid>
      <div className="grid gap-4 @3xl:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-2xl bg-card p-5">
          <h3 className="text-body font-medium text-foreground">
            Busiest spaces, 30 days
          </h3>
          <BarList
            empty="No posts in the last 30 days"
            items={data.topSpaces.map((s) => ({
              key: s.slug,
              label: (
                <Link href={`/spaces/${s.slug}`} className="hover:underline">
                  {s.name}
                </Link>
              ),
              value: s.posts,
            }))}
          />
        </div>
        <div className="flex flex-col gap-3 rounded-2xl bg-card p-5">
          <h3 className="text-body font-medium text-foreground">
            Top threads this week
          </h3>
          {data.topThreads.length === 0 ? (
            <p className="text-body text-muted-foreground">
              No new threads this week
            </p>
          ) : (
            <ol className="flex flex-col gap-2">
              {data.topThreads.map((t) => (
                <li key={t.id} className="flex items-baseline gap-3">
                  <Link
                    href={`/spaces/${t.spaceSlug}/${t.id}`}
                    className="min-w-0 flex-1 truncate text-body text-foreground hover:underline"
                  >
                    {t.title}
                  </Link>
                  <span className="shrink-0 text-caption tabular-nums text-muted-foreground">
                    {t.space} · {t.score} votes · {t.comments} comments
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </DashboardSection>
  );
}
