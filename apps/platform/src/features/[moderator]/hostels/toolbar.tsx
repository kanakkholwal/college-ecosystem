"use client";

import {
  ToolbarSearch,
  ToolbarSegments,
} from "@/components/application/hostel/toolbar";

export function HostelDirectoryToolbar() {
  return (
    <>
      <ToolbarSearch
        id="hostel-search"
        label="Search hostels"
        placeholder="Hostel or warden, e.g. Kailash"
      />
      <ToolbarSegments
        param="type"
        label="Hostel type"
        options={[
          { value: "male", label: "Boys" },
          { value: "female", label: "Girls" },
          { value: "guest_hostel", label: "Guests" },
        ]}
      />
    </>
  );
}
