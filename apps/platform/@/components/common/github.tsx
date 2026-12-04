import { cn } from "@/lib/utils";
import { GitFork, Star } from "lucide-react";
import { Suspense } from "react";
import { useServerData } from "~/lib/query";
import { FALLBACK_STATS } from "~/lib/third-party/github";
import { getRepoStatsFn } from "~/lib/third-party/github.fn";
import { appConfig } from "~/project.config";

const compact = new Intl.NumberFormat("en", { notation: "compact" });

function RepoButton({
  href,
  label,
  count,
  icon: Icon,
}: {
  href: string;
  label: string;
  count: number;
  icon: typeof Star;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label} on GitHub, ${count}`}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-background px-2.5 text-sm font-medium text-foreground shadow-(--surface-shadow) outline-none transition-[scale,color] duration-(--duration-fast) hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-(--press-scale) dark:bg-popover"
    >
      <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
      {label}
      <span className="tabular-nums text-muted-foreground">
        {compact.format(count)}
      </span>
    </a>
  );
}

function RepoButtonsView({
  stars,
  forks,
  className,
}: {
  stars: number;
  forks: number;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <RepoButton
        href={`${appConfig.githubRepo}/fork`}
        label="Fork"
        count={forks}
        icon={GitFork}
      />
      <RepoButton
        href={appConfig.githubRepo}
        label="Star"
        count={stars}
        icon={Star}
      />
    </div>
  );
}

function RepoButtonsData({ className }: { className?: string }) {
  const stats = useServerData(["github-stats"], () => getRepoStatsFn());
  return (
    <RepoButtonsView
      stars={stats.stars}
      forks={stats.forks}
      className={className}
    />
  );
}

/** GitHub-style Fork and Star buttons with live counts; renders fallback counts while loading. */
export default function GithubRepoButtons({
  className,
}: {
  className?: string;
}) {
  return (
    <Suspense
      fallback={
        <RepoButtonsView
          stars={FALLBACK_STATS.stars}
          forks={FALLBACK_STATS.forks}
          className={className}
        />
      }
    >
      <RepoButtonsData className={className} />
    </Suspense>
  );
}
