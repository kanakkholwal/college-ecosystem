import { getRepoStatsLiveFn } from "~/lib/platform-stats.fn";
import { useServerData } from "~/lib/query";
import { getRepoContributors } from "~/lib/third-party/github";
import { appConfig } from "~/project.config";
import AboutContent from "./page-client";

export default function AboutPage() {
  // GitHub rate limits or outages shouldn't take the About page down; missing numbers are hidden.
  const [contributors, stats] = useServerData(["about/page/AboutPage"], () =>
    Promise.all([
      getRepoContributors(appConfig.githubUri).catch((err) => {
        console.error("[about] contributors unavailable", err);
        return [];
      }),
      getRepoStatsLiveFn().catch((err) => {
        console.error("[about] repo stats unavailable", err);
        return null;
      }),
    ])
  );

  return <AboutContent contributors={contributors} stats={stats} />;
}
