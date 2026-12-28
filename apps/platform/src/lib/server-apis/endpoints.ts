import type { ApiConfigEntry, ApiConfigMap } from "./base-api";
import type { APITypes, ApiResponse } from "./types";
/*
 **  Result APIs
 */
export type Endpoints = {
  results: ApiConfigMap<{
    [K in keyof APITypes["results"]]: ApiConfigEntry<
      APITypes["results"][K]["payload"],
      ApiResponse<APITypes["results"][K]["response"]>
    >;
  }>;
};
// Only scraping stays on apps/server; result CRUD and maintenance run in this app (~/lib/result-admin).
const results: Endpoints["results"] = {
  getResultByRollNoFromSite: {
    url: "/api/results/:rollNo/scrape",
    method: "POST",
    transformParams: (payload) => ({
      rollNo: payload,
    }),
    transformResponse: (res: unknown) =>
      res as ApiResponse<
        APITypes["results"]["getResultByRollNoFromSite"]["response"]
      >,
  },
} as const;

const serverApis = {
  results,
} as const;

export default serverApis;
