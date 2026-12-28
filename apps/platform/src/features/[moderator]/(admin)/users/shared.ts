import {
  getDepartmentCode,
  getDepartmentShort,
} from "~/constants/core.departments";
import { changeCase } from "~/utils/string";

export const roleLabel = (role: string) =>
  changeCase(role.replaceAll("_", " "), "title");

// MultiSelect wraps chips by default; this keeps it one control tall and lets chips truncate.
export const MULTI_SELECT_ONE_ROW =
  "flex-nowrap overflow-hidden *:data-[slot=badge]:min-w-0 *:data-[slot=badge]:shrink";

export const FRAME = "rounded-2xl bg-card p-1";
export const TILE = "rounded-xl bg-background dark:bg-popover";

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";

export const departmentShort = (department: string) =>
  getDepartmentShort(getDepartmentCode(department)) || department;

export const formatDate = (value: Date | string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

export const PAGE_SIZES: readonly number[] = [10, 20, 50, 100];
export const SORT_FIELDS = ["name", "department", "createdAt"] as const;

export type UsersQuery = {
  query: string;
  field: "email" | "name";
  role: "admin" | "user" | null;
  sort: (typeof SORT_FIELDS)[number];
  dir: "asc" | "desc";
  page: number;
  size: number;
};

type RawParams = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export function parseUsersQuery(raw: RawParams): UsersQuery {
  const size = Number(one(raw.size));
  const page = Number(one(raw.page));
  const sort = one(raw.sort);
  const role = one(raw.role);
  return {
    query: (one(raw.query) ?? "").trim(),
    field: one(raw.field) === "name" ? "name" : "email",
    role: role === "admin" || role === "user" ? role : null,
    sort: SORT_FIELDS.includes(sort as UsersQuery["sort"])
      ? (sort as UsersQuery["sort"])
      : "createdAt",
    dir: one(raw.dir) === "asc" ? "asc" : "desc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    size: PAGE_SIZES.includes(size) ? size : PAGE_SIZES[0],
  };
}

/** Query string for `query` with `patch` applied; defaults are left out so URLs stay short. */
export function toSearch(query: UsersQuery, patch: Partial<UsersQuery>) {
  const next = { ...query, ...patch };
  const params = new URLSearchParams();
  if (next.query) params.set("query", next.query);
  if (next.field !== "email") params.set("field", next.field);
  if (next.role) params.set("role", next.role);
  if (next.sort !== "createdAt") params.set("sort", next.sort);
  if (next.dir !== "desc") params.set("dir", next.dir);
  if (next.page > 1) params.set("page", String(next.page));
  if (next.size !== PAGE_SIZES[0]) params.set("size", String(next.size));
  const qs = params.toString();
  return qs ? `?${qs}` : "?";
}
