"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { refreshFacultyDirectoryFn } from "~/lib/faculty.fn";

/** Re-scrapes the faculty pages on the college site; sign-up reads this list to give faculty their role. */
export function FacultyRefreshButton() {
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setBusy(true);
    try {
      const result = await refreshFacultyDirectoryFn();
      if (result.ok) toast.success(result.data.message);
      else toast.error(result.error);
    } catch {
      toast.error("Couldn't refresh the faculty list. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      variant="outline"
      onClick={refresh}
      loading={busy}
      loadingLabel="Refreshing…"
      title="Scrape every department page for faculty names and emails"
    >
      <RefreshCw aria-hidden="true" />
      Refresh faculty list
    </Button>
  );
}
