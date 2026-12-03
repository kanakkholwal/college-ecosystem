import { createServerFn } from "@tanstack/react-start";
import { extractVisitorCount, FALLBACK_STATS, getRepoStats } from "./github";

export const getRepoStatsFn = createServerFn({ method: "GET" }).handler(
  async () => getRepoStats().catch(() => FALLBACK_STATS)
);

export const extractVisitorCountFn = createServerFn({ method: "GET" }).handler(
  () => extractVisitorCount()
);
