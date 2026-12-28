import { createServerFn } from "@tanstack/react-start";
import { getSiteAnalytics } from "./analytics/service";
import { getRepoStatsCached } from "./github-stats";

export const getRepoStatsLiveFn = createServerFn({ method: "GET" }).handler(
  () => getRepoStatsCached()
);

export const getSiteAnalyticsFn = createServerFn({ method: "GET" }).handler(
  () => getSiteAnalytics()
);
