import {
  ChevronLeft,
  ChevronRight,
  History,
  SearchX,
  Tickets,
  TriangleAlert,
} from "lucide-react";
import { Suspense } from "react";
import {
  DataFrame,
  FrameFooter,
  FrameRowsSkeleton,
  FrameState,
  MobileRow,
  MobileRows,
  OUTPASS_STATUS_META,
  OutpassStatusTag,
  PageLink,
  REASON_LABEL,
  shortDateTime,
  TableFrame,
  Td,
  Th,
} from "@/components/application/hostel/ui";
import {
  WorkspaceHead,
  WorkspacePage,
} from "@/components/application/hostel/workspace";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import {
  getOutPassHistoryForHostel,
  type OutpassLogRow,
} from "~/actions/hostel.outpass";
import { OUTPASS_STATUS } from "~/constants/hostel.outpass";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";
import type { OutPassType } from "~/models/hostel_n_outpass";
import { OutpassLogToolbar } from "./toolbar";

const PAGE_SIZE = 25;

type RawParams = Record<string, string | string[] | undefined>;
type LogQuery = {
  query: string;
  status: OutPassType["status"] | null;
  sort: "asc" | "desc";
  page: number;
};

const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

function parseQuery(raw: RawParams): LogQuery {
  const status = one(raw.status);
  const page = Number(one(raw.page));
  return {
    query: (one(raw.query) ?? "").trim(),
    status: OUTPASS_STATUS.includes(status as OutPassType["status"])
      ? (status as OutPassType["status"])
      : null,
    sort: one(raw.sort) === "asc" ? "asc" : "desc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

function toSearch(query: LogQuery, patch: Partial<LogQuery>) {
  const next = { ...query, ...patch };
  const params = new URLSearchParams();
  if (next.query) params.set("query", next.query);
  if (next.status) params.set("status", next.status);
  if (next.sort === "asc") params.set("sort", "asc");
  if (next.page > 1) params.set("page", String(next.page));
  const qs = params.toString();
  return qs ? `?${qs}` : "?";
}

const isLate = (row: Pick<OutpassLogRow, "actualInTime" | "expectedInTime">) =>
  !!row.actualInTime &&
  new Date(row.actualInTime) > new Date(row.expectedInTime);

export default function OutpassLogsPage({
  params,
  searchParams,
}: {
  params: { moderator: string; slug: string };
  searchParams: RawParams;
}) {
  const [{ moderator, slug }, raw] = [params, searchParams];
  const query = parseQuery(raw);
  const base = `/${moderator}/h/${slug}`;

  return (
    <WorkspacePage>
      <WorkspaceHead
        title="Outpass logs"
        description="Every request from this hostel with its exit and return times."
        actions={
          <ButtonLink href={`${base}/outpass-requests`} variant="outline">
            <Tickets aria-hidden="true" />
            Pending queue
          </ButtonLink>
        }
      />
      <DataFrame label="Outpass logs" toolbar={<OutpassLogToolbar />}>
        <Suspense key={JSON.stringify(query)} fallback={<FrameRowsSkeleton />}>
          <LogResults slug={slug} base={base} query={query} />
        </Suspense>
      </DataFrame>
    </WorkspacePage>
  );
}

function LogResults({
  slug,
  base,
  query,
}: {
  slug: string;
  base: string;
  query: LogQuery;
}) {
  const res = useServerData(["hostel-outpass-logs", slug, query], () =>
    getOutPassHistoryForHostel({
      slug,
      query: query.query,
      status: query.status ?? undefined,
      page: query.page,
      limit: PAGE_SIZE,
      sortBy: query.sort,
    })
  );
  if (!res.ok) {
    return (
      <FrameState
        tone="error"
        icon={<TriangleAlert />}
        title="Outpass logs couldn't load"
        description="Refresh the page to try again."
      />
    );
  }

  const { rows, total } = res.data;
  const filtered = Boolean(query.query || query.status);

  if (rows.length === 0) {
    return filtered || query.page > 1 ? (
      <FrameState
        icon={<SearchX />}
        title="No outpasses match"
        description="Check the roll number, or clear the status filter."
        action={
          <ButtonLink href="?" variant="outline">
            Clear search and filters
          </ButtonLink>
        }
      />
    ) : (
      <FrameState
        icon={<History />}
        title="No outpasses yet"
        description="Requests from residents are logged here once they're sent."
      />
    );
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = (query.page - 1) * PAGE_SIZE + 1;
  const to = from + rows.length - 1;
  const summary = `Showing ${from} to ${to} of ${total.toLocaleString("en-IN")} outpasses${query.status ? `, ${OUTPASS_STATUS_META[query.status].label.toLowerCase()}` : ""}`;
  const studentHref = (row: OutpassLogRow) =>
    row.student ? `${base}/outpass-logs/${row.student._id}` : null;

  return (
    <>
      <TableFrame
        caption={summary}
        variant="tile"
        className="hidden @2xl:block"
      >
        <thead>
          <tr>
            <Th>Student</Th>
            <Th>Status</Th>
            <Th className="hidden @4xl:table-cell">Reason</Th>
            <Th>Out</Th>
            <Th>Back</Th>
            <Th className="hidden @5xl:table-cell">Requested</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row._id}
              className="group/row transition-colors duration-150 hover:bg-muted/50"
            >
              <Td>
                <StudentName row={row} href={studentHref(row)} />
              </Td>
              <Td>
                <OutpassStatusTag status={row.status} />
              </Td>
              <Td className="hidden @4xl:table-cell">
                {REASON_LABEL[row.reason] ?? row.reason}
              </Td>
              <Td className="whitespace-nowrap tabular-nums">
                <OutTime row={row} />
              </Td>
              <Td className="whitespace-nowrap tabular-nums">
                <BackTime row={row} />
              </Td>
              <Td className="hidden whitespace-nowrap tabular-nums text-muted-foreground @5xl:table-cell">
                {shortDateTime(row.createdAt)}
              </Td>
            </tr>
          ))}
        </tbody>
      </TableFrame>
      <MobileRows label={summary}>
        {rows.map((row) => (
          <MobileRow key={row._id}>
            <div className="flex items-start justify-between gap-3">
              <StudentName row={row} href={studentHref(row)} />
              <OutpassStatusTag status={row.status} />
            </div>
            <div className="grid grid-cols-2 gap-3 text-body tabular-nums">
              <div>
                <OutTime row={row} />
              </div>
              <div>
                <BackTime row={row} />
              </div>
            </div>
          </MobileRow>
        ))}
      </MobileRows>
      <FrameFooter>
        <span aria-live="polite">{summary}</span>
        <nav aria-label="Pagination" className="flex items-center gap-2">
          <span className="tabular-nums">
            Page {query.page} of {pageCount}
          </span>
          <PageLink
            href={toSearch(query, { page: query.page - 1 })}
            disabled={query.page <= 1}
            label="Previous page"
          >
            <ChevronLeft aria-hidden="true" />
          </PageLink>
          <PageLink
            href={toSearch(query, { page: query.page + 1 })}
            disabled={query.page >= pageCount}
            label="Next page"
          >
            <ChevronRight aria-hidden="true" />
          </PageLink>
        </nav>
      </FrameFooter>
    </>
  );
}

function StudentName({
  row,
  href,
}: {
  row: OutpassLogRow;
  href: string | null;
}) {
  return (
    <span className="block min-w-0">
      {href && row.student ? (
        <Link
          href={href}
          className="block truncate rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {row.student.name}
        </Link>
      ) : (
        <span className="text-muted-foreground">Unknown student</span>
      )}
      <span className="block font-mono text-caption text-muted-foreground">
        {row.student?.rollNumber ?? "No roll number"}, room {row.roomNumber}
      </span>
    </span>
  );
}

function OutTime({ row }: { row: OutpassLogRow }) {
  return (
    <>
      <span className="block text-foreground">
        {shortDateTime(row.actualOutTime ?? row.expectedOutTime)}
      </span>
      <span className="block text-caption text-muted-foreground">
        {row.actualOutTime ? "Exited" : "Planned exit"}
      </span>
    </>
  );
}

function BackTime({ row }: { row: OutpassLogRow }) {
  const late = isLate(row);
  return (
    <>
      <span className="block text-foreground">
        {shortDateTime(row.actualInTime ?? row.expectedInTime)}
      </span>
      <span
        className={cn(
          "block text-caption",
          late ? "font-medium text-destructive" : "text-muted-foreground"
        )}
      >
        {row.actualInTime ? (late ? "Returned late" : "Returned") : "Due back"}
      </span>
    </>
  );
}
