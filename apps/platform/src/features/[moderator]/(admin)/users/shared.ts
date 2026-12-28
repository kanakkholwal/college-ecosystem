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
