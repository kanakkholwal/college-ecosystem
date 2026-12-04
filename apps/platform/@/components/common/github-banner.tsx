import { Icon, type IconType } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { GitBranch, Star, Users } from "lucide-react";
import { Suspense } from "react";
import { useServerData } from "~/lib/query";
import { getRepoStatsFn } from "~/lib/third-party/github.fn";
import { appConfig } from "~/project.config";

interface GithubBannerProps {
  className?: string;
}

const compact = new Intl.NumberFormat("en", { notation: "compact" });

export default function GithubBanner(props: GithubBannerProps) {
  return (
    <Suspense fallback={null}>
      <GithubBannerContent {...props} />
    </Suspense>
  );
}

function GithubBannerContent({ className }: GithubBannerProps) {
  const stats = useServerData(["github-stats"], () => getRepoStatsFn());
  const [owner, repo] = appConfig.githubUri.split("/");

  return (
    <section
      aria-labelledby="open-source"
      className={cn("mx-auto w-full max-w-3xl px-4 py-16", className)}
    >
      <div className="rounded-2xl bg-card p-1">
        <div className="flex flex-col gap-6 rounded-xl bg-background p-6 sm:p-8 dark:bg-popover">
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
              <Icon name="github" className="size-3.5" />
              {owner}/{repo}
            </p>
            <h2
              id="open-source"
              className="text-2xl font-medium tracking-tight text-foreground"
            >
              Built in the open
            </h2>
            <p className="max-w-xl text-pretty text-sm text-muted-foreground">
              Students build and run this platform. The code is public, so
              anyone can read how it works, report a bug or send a fix.
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-4">
            <Stat
              Icon={Star}
              label="Stars"
              value={compact.format(stats.stars)}
            />
            <Stat
              Icon={GitBranch}
              label="Forks"
              value={compact.format(stats.forks)}
            />
            <Stat
              Icon={Users}
              label="Contributors"
              value={`${stats.contributors}+`}
            />
          </dl>

          <div className="flex flex-wrap gap-2">
            <Button
              href={appConfig.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              variant="dark"
              size="sm"
            >
              <Star />
              Star on GitHub
            </Button>
            <Button
              href={`${appConfig.githubRepo}/issues`}
              target="_blank"
              rel="noopener noreferrer"
              variant="secondary"
              size="sm"
            >
              Report an issue
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-2.5 pb-1.5">
          <p className="text-xs text-muted-foreground">
            Maintained by{" "}
            <span className="text-foreground">
              {appConfig.creator || "the community"}
            </span>
          </p>
          <div className="flex items-center gap-0.5">
            {(Object.entries(appConfig.socials) as [IconType, string][]).map(
              ([key, value]) => (
                <a
                  key={key}
                  href={value}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={key}
                  title={key}
                  className="grid size-7 place-items-center rounded-md text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-popover"
                >
                  <Icon name={key} className="size-3.5" />
                </a>
              )
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({
  Icon: StatIcon,
  label,
  value,
}: {
  Icon: typeof Star;
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-card p-3">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <StatIcon className="size-3.5" aria-hidden="true" />
        {label}
      </dt>
      <dd className="text-xl font-medium tabular-nums text-foreground">
        {value}
      </dd>
    </div>
  );
}
