import { Building2, SearchX, TriangleAlert } from "lucide-react";
import { Suspense } from "react";
import {
  HostelRows,
  HostelRowsSkeleton,
} from "@/components/application/hostel/hostel-card";
import {
  DataFrame,
  FrameFooter,
  FrameState,
} from "@/components/application/hostel/ui";
import { HeaderBar } from "@/components/common/header-bar";
import { ButtonLink } from "@/components/utils/link";
import { getHostels } from "~/actions/hostel.core";
import { useServerData } from "~/lib/query";
import { HostelDirectoryActions, ImportFromSiteButton } from "./client";
import { HostelDirectoryToolbar } from "./toolbar";

type RawParams = Record<string, string | string[] | undefined>;
type Filters = { query: string; type: string | null };

const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default function HostelDirectoryPage({
  params,
  searchParams,
}: {
  params: { moderator: string };
  searchParams?: RawParams;
}) {
  const { moderator } = params;
  const filters: Filters = {
    query: (one(searchParams?.query) ?? "").trim().toLowerCase(),
    type: one(searchParams?.type) ?? null,
  };

  return (
    <div className="@container flex flex-col gap-6">
      <HeaderBar
        Icon={Building2}
        titleNode="Hostels"
        descriptionNode="Every hostel on campus. Open one to see its numbers, staff and workspace."
        actionNode={<HostelDirectoryActions />}
      />
      <DataFrame label="Hostels" toolbar={<HostelDirectoryToolbar />}>
        <Suspense fallback={<HostelRowsSkeleton />}>
          <HostelList moderator={moderator} filters={filters} />
        </Suspense>
      </DataFrame>
    </div>
  );
}

function HostelList({
  moderator,
  filters,
}: {
  moderator: string;
  filters: Filters;
}) {
  const res = useServerData(["hostels/page/HostelGrid", moderator], () =>
    getHostels()
  );
  if (!res.ok) {
    return (
      <FrameState
        tone="error"
        icon={<TriangleAlert />}
        title="Hostels couldn't load"
        description="Refresh the page to try again."
      />
    );
  }
  const hostels = res.data;

  if (hostels.length === 0) {
    return (
      <FrameState
        icon={<Building2 />}
        title="No hostels yet"
        description="Import the hostels listed on the college site, or add one by hand."
        action={<ImportFromSiteButton />}
      />
    );
  }

  const q = filters.query;
  const shown = hostels.filter(
    (h) =>
      (!filters.type || h.gender === filters.type) &&
      (!q ||
        h.name.toLowerCase().includes(q) ||
        h.warden?.name?.toLowerCase().includes(q) ||
        h.warden?.email?.toLowerCase().includes(q))
  );

  if (shown.length === 0) {
    return (
      <FrameState
        icon={<SearchX />}
        title="No hostels match"
        description={`None of the ${hostels.length} hostels match that search.`}
        action={
          <ButtonLink href="?" variant="outline">
            Clear search and filters
          </ButtonLink>
        }
      />
    );
  }

  return (
    <>
      {/* The layout admits only campus-wide roles, and they can open every hostel. */}
      <HostelRows
        hostels={shown}
        hrefFor={(slug) => `/${moderator}/hostels/${slug}`}
      />
      <FrameFooter>
        <span aria-live="polite">
          {shown.length} of {hostels.length} hostels
        </span>
      </FrameFooter>
    </>
  );
}
