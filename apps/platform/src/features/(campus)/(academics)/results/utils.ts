export type ResultSearch = {
  query: string;
  page: number;
  batch: string;
  branch: string;
  programme: string;
  cache: string;
  freshers: string;
};

/** Defaults match the nuqs parsers the results UI writes these keys with. */
export function parseResultSearch(
  search: Record<string, string | undefined>
): ResultSearch {
  const page = Number.parseInt(search.page ?? "", 10);
  return {
    query: search.query ?? "",
    page: Number.isNaN(page) ? 1 : page,
    batch: search.batch ?? "all",
    branch: search.branch ?? "all",
    programme: search.programme ?? "all",
    cache: search.cache ?? "",
    freshers: search.freshers ?? "0",
  };
}
