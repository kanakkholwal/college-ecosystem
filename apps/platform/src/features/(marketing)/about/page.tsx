
import {
  FALLBACK_STATS,
  getRepoContributors,
  getRepoStats,
} from "~/lib/third-party/github";
import { appConfig, } from "~/project.config";
import AboutContent from "./page-client";
import { useServerData } from "~/lib/query";
export default function AboutPage() {
  // GitHub rate limits or outages shouldn't take the About page down.
  const [contributors, stats] = useServerData(["about/page/AboutPage"], () =>
    Promise.all([
      getRepoContributors(appConfig.githubUri).catch((err) => {
        console.error("[about] contributors unavailable", err);
        return [];
      }),
      getRepoStats(appConfig.githubUri).catch((err) => {
        console.error("[about] repo stats unavailable", err);
        return { ...FALLBACK_STATS };
      }),
    ])
  );

  return <AboutContent contributors={contributors} stats={stats} />;
}
