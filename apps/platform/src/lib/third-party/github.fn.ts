import { createServerFn } from "@tanstack/react-start";
import { getRepoContributors, getRepoStatsCached } from "~/lib/github-stats";
import { extractVisitorCount, FALLBACK_STATS, type StatsData } from "./github";

// Shares the hourly cached repo stats with the homepage band, so pages with the star button do not
// each call the GitHub API.
export const getRepoStatsFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<StatsData> => {
    const [repo, visitors] = await Promise.all([
      getRepoStatsCached(),
      extractVisitorCount(),
    ]);
    if (!repo) return { ...FALLBACK_STATS, visitors };
    return {
      stars: repo.stars,
      forks: repo.forks,
      contributors: repo.contributors ?? FALLBACK_STATS.contributors,
      visitors,
    };
  }
);

export const extractVisitorCountFn = createServerFn({ method: "GET" }).handler(
  () => extractVisitorCount()
);

export const getRepoContributorsFn = createServerFn({ method: "GET" }).handler(
  () => getRepoContributors()
);
