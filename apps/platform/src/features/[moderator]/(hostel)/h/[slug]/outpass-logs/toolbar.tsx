"use client";

import {
  ToolbarSearch,
  ToolbarSegments,
} from "@/components/application/hostel/toolbar";

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "in_use", label: "Out now" },
  { value: "processed", label: "Returned" },
];

export function OutpassLogToolbar() {
  return (
    <>
      <ToolbarSearch
        id="outpass-log-search"
        label="Search outpasses"
        placeholder="Name or roll number, e.g. 23BEC001"
      />
      <ToolbarSegments
        param="status"
        label="Filter by status"
        options={STATUS_OPTIONS}
      />
      <ToolbarSegments
        param="sort"
        label="Order"
        allLabel="Newest"
        options={[{ value: "asc", label: "Oldest" }]}
      />
    </>
  );
}
