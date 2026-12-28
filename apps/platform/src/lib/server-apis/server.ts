import { serverFetch } from "~/lib/fetch-server";
import { createApiInstance } from "./base-api";
import endpoints from "./endpoints";

export const results = createApiInstance(serverFetch, endpoints.results);

const serverApis = {
  results,
} as const;

export default serverApis;
