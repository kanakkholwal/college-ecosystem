import {
  ArrowLeft,
  Ban,
  CircleCheck,
  FileSpreadsheet,
  SearchX,
  TriangleAlert,
  Users,
} from "lucide-react";
import { Suspense } from "react";
import {
  campusFormat,
  DataFrame,
  FrameFooter,
  FrameRowsSkeleton,
  FrameState,
  MobileRow,
  MobileRows,
  Pill,
  TableFrame,
  Td,
  Th,
} from "@/components/application/hostel/ui";
import {
  WorkspaceHead,
  WorkspacePage,
} from "@/components/application/hostel/workspace";
import { ButtonLink } from "@/components/utils/link";
import { getHostelResidents, type HostelResident } from "~/actions/hostel.core";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";
import { ImportResidents, ResidentToolbar } from "./client";

type RawParams = Record<string, string | string[] | undefined>;
type Filters = { query: string; status: string | null; room: string | null };

const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default function ResidentsPage({
  params,
  searchParams,
}: {
  params: { moderator: string; slug: string };
  searchParams: RawParams;
}) {
  const [{ moderator, slug }, raw] = [params, searchParams];
  const importing = one(raw.view) === "import";
  const base = `/${moderator}/h/${slug}`;
  const filters: Filters = {
    query: (one(raw.query) ?? "").trim().toLowerCase(),
    status: one(raw.status) ?? null,
    room: one(raw.room) ?? null,
  };

  return (
    <WorkspacePage>
      <WorkspaceHead
        title={importing ? "Import residents" : "Residents"}
        description={
          importing
            ? "Existing residents keep their room and get the new CGPI."
            : "Students allotted to this hostel, their rooms and outpass access."
        }
        actions={
          importing ? (
            <ButtonLink href={`${base}/students`} variant="outline">
              <ArrowLeft aria-hidden="true" />
              Back to residents
            </ButtonLink>
          ) : (
            <ButtonLink href={`${base}/students?view=import`} variant="default">
              <FileSpreadsheet aria-hidden="true" />
              Import from sheet
            </ButtonLink>
          )
        }
      />
      {importing ? (
        <ImportResidents slug={slug} />
      ) : (
        <DataFrame label="Residents" toolbar={<ResidentToolbar />}>
          <Suspense fallback={<FrameRowsSkeleton rows={8} />}>
            <ResidentsBody slug={slug} base={base} filters={filters} />
          </Suspense>
        </DataFrame>
      )}
    </WorkspacePage>
  );
}

const isBarred = (r: HostelResident, now: number) =>
  r.banned && (!r.bannedTill || new Date(r.bannedTill).getTime() > now);

function matches(r: HostelResident & { barred: boolean }, f: Filters) {
  const q = f.query;
  if (
    q &&
    !r.name.toLowerCase().includes(q) &&
    !r.rollNumber.toLowerCase().includes(q) &&
    !r.roomNumber.toLowerCase().includes(q)
  ) {
    return false;
  }
  if (f.status === "banned" && !r.barred) return false;
  if (f.status === "active" && r.barred) return false;
  if (f.room === "unknown" && r.roomNumber !== "UNKNOWN") return false;
  if (f.room === "assigned" && r.roomNumber === "UNKNOWN") return false;
  return true;
}

// Filters run over the cached list, so changing one never refetches.
function ResidentsBody({
  slug,
  base,
  filters,
}: {
  slug: string;
  base: string;
  filters: Filters;
}) {
  const res = useServerData(["hostel-residents", slug], () =>
    getHostelResidents(slug)
  );
  if (!res.ok) {
    return (
      <FrameState
        tone="error"
        icon={<TriangleAlert />}
        title="Residents couldn't load"
        description="Refresh the page to try again."
      />
    );
  }

  if (res.data.length === 0) {
    return (
      <FrameState
        icon={<Users />}
        title="No residents yet"
        description="Import a sheet of roll numbers, names and CGPI to add residents."
        action={
          <ButtonLink href={`${base}/students?view=import`} variant="default">
            Import from sheet
          </ButtonLink>
        }
      />
    );
  }

  const now = Date.now();
  const rows = res.data
    .map((r) => ({ ...r, barred: isBarred(r, now) }))
    .filter((r) => matches(r, filters));

  if (rows.length === 0) {
    return (
      <FrameState
        icon={<SearchX />}
        title="No residents match"
        description={`None of the ${res.data.length} residents match that search.`}
        action={
          <ButtonLink href="?" variant="outline">
            Clear search and filters
          </ButtonLink>
        }
      />
    );
  }

  const summary = `${rows.length} of ${res.data.length} residents`;
  const logHref = (id: string) => `${base}/outpass-logs/${id}`;
  return (
    <>
      <TableFrame
        caption={summary}
        variant="tile"
        className="hidden @2xl:block"
      >
        <thead>
          <tr>
            <Th>Resident</Th>
            <Th>Room</Th>
            <Th>CGPI</Th>
            <Th>Outpass access</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r._id}
              className="group/row transition-colors duration-150 hover:bg-muted/50"
            >
              <Td>
                <ResidentName resident={r} href={logHref(r._id)} />
              </Td>
              <Td className="whitespace-nowrap">
                <Room value={r.roomNumber} />
              </Td>
              <Td className="tabular-nums">
                {r.cgpi !== null ? (
                  r.cgpi.toFixed(2)
                ) : (
                  <span className="text-muted-foreground">None</span>
                )}
              </Td>
              <Td>
                <Access barred={r.barred} till={r.bannedTill} />
              </Td>
            </tr>
          ))}
        </tbody>
      </TableFrame>
      <MobileRows label={summary}>
        {rows.map((r) => (
          <MobileRow key={r._id}>
            <div className="flex items-start justify-between gap-3">
              <ResidentName resident={r} href={logHref(r._id)} />
              <Access barred={r.barred} till={r.bannedTill} />
            </div>
            <p className="text-body text-muted-foreground">
              Room <Room value={r.roomNumber} />
              {r.cgpi !== null && (
                <>
                  , CGPI{" "}
                  <span className="tabular-nums text-foreground">
                    {r.cgpi.toFixed(2)}
                  </span>
                </>
              )}
            </p>
          </MobileRow>
        ))}
      </MobileRows>
      <FrameFooter>
        <span aria-live="polite">{summary}</span>
      </FrameFooter>
    </>
  );
}

function ResidentName({
  resident,
  href,
}: {
  resident: HostelResident;
  href: string;
}) {
  return (
    <span className="block min-w-0">
      <Link
        href={href}
        className="block truncate rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {resident.name}
      </Link>
      <span className="block font-mono text-caption text-muted-foreground">
        {resident.rollNumber}
      </span>
    </span>
  );
}

function Room({ value }: { value: string }) {
  return value === "UNKNOWN" ? (
    <span className="text-muted-foreground">not set</span>
  ) : (
    <span className="font-mono text-foreground">{value}</span>
  );
}

function Access({ barred, till }: { barred: boolean; till: string | null }) {
  if (!barred) {
    return (
      <Pill Icon={CircleCheck} tone="text-success">
        Allowed
      </Pill>
    );
  }
  return (
    <Pill Icon={Ban} tone="text-destructive">
      Barred
      {till && (
        <span className="font-normal text-muted-foreground">
          until {campusFormat(till, { day: "numeric", month: "short" })}
        </span>
      )}
    </Pill>
  );
}
