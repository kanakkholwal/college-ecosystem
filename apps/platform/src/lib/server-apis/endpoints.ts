import type { ApiConfigEntry, ApiConfigMap } from "./base-api";
import type { ApiResponse, APITypes } from "./types";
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
  hostels: ApiConfigMap<{
    [K in keyof APITypes["hostels"]]: ApiConfigEntry<
      APITypes["hostels"][K]["payload"],
      ApiResponse<APITypes["hostels"][K]["response"]>
    >;
  }>;
  departments: ApiConfigMap<{
    [K in keyof APITypes["departments"]]: ApiConfigEntry<
      APITypes["departments"][K]["payload"],
      ApiResponse<APITypes["departments"][K]["response"]>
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

/*
 **  Hostel APIs
 */

export const hostels: Endpoints["hostels"] = {
  getAll: {
    url: "/api/hostels",
    method: "GET",
    transformResponse: (res: unknown) =>
      res as ApiResponse<APITypes["hostels"]["getAll"]["response"]>,
  },
  allotRoomsFromExcel: {
    url: "/api/hostels/allotment/rooms-from-excel",
    method: "POST",
    transformBody: (
      payload: APITypes["hostels"]["allotRoomsFromExcel"]["payload"]
    ) => payload,
    transformResponse: (res: unknown) =>
      res as ApiResponse<
        APITypes["hostels"]["allotRoomsFromExcel"]["response"]
      >,
  },
} as const;

/*
 **  Departments API
 */

export const departments: Endpoints["departments"] = {
  getAll: {
    url: "/api/departments",
    method: "GET",
    transformResponse: (res: unknown) =>
      res as ApiResponse<APITypes["departments"]["getAll"]["response"]>,
  },
  getList: {
    url: "/api/departments/list",
    method: "GET",
    transformResponse: (res: unknown) =>
      res as ApiResponse<APITypes["departments"]["getList"]["response"]>,
  },
} as const;

/*
 **  Exports
 */

const serverApis = {
  results,
  hostels,
  departments,
} as const;

export default serverApis;
