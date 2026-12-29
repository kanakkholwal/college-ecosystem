import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  SearchX,
  TriangleAlert,
  UserPlus,
  Users,
} from "lucide-react";
import { EmptyNote } from "@/components/application/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { auth } from "~/auth";
import { useServerData } from "~/lib/query";
import { Link } from "~/lib/router";
import {
  departmentShort,
  FRAME,
  formatDate,
  PAGE_SIZES,
  roleLabel,
  TILE,
  toSearch,
  type UsersQuery,
} from "./shared";
import { RolePills, UserAvatar, VerifiedPill } from "./ui";
import { PageSizeSelect, UserRowActions } from "./users-controls";

type Row = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: string;
  otherRoles: string[];
  department: string;
  emailVerified: boolean;
  createdAt: Date;
};

// better-auth's admin plugin rejects non-admin sessions inside listUsers.
const fetchUsersFn = createServerFn({ method: "GET" })
  .validator((query: UsersQuery) => query)
  .handler(async ({ data: query }) => {
    try {
      return await fetchUsers(query);
    } catch (error) {
      console.error("listUsers failed:", error);
      return null;
    }
  });

async function fetchUsers(query: UsersQuery) {
  const res = await auth.api.listUsers({
    headers: getRequest().headers,
    query: {
      limit: query.size,
      offset: (query.page - 1) * query.size,
      sortBy: query.sort,
      sortDirection: query.dir,
      ...(query.query && {
        searchField: query.field,
        searchOperator: "contains" as const,
        // Names are stored upper-case; emails lower-case.
        searchValue:
          query.field === "name"
            ? query.query.toUpperCase()
            : query.query.toLowerCase(),
      }),
      ...(query.role && {
        filterField: "role",
        filterOperator: "eq" as const,
        filterValue: query.role,
      }),
    },
  });
  const rows: Row[] = res.users.map((user) => {
    const extra = user as typeof user & {
      other_roles?: string[];
      department?: string;
    };
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image ?? null,
      role: user.role ?? "user",
      otherRoles: extra.other_roles ?? [],
      department: extra.department ?? "",
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
    };
  });
  return { rows, total: res.total ?? rows.length };
}

/** Grey frame holding the list: heading row, then the white tile or the mobile rows. */
function ListFrame({
  meta,
  children,
}: {
  meta?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby="users-list-heading"
      className={cn(FRAME, "flex flex-col gap-1")}
    >
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
        <h2
          id="users-list-heading"
          className="text-body-lg font-medium text-foreground"
        >
          Accounts
        </h2>
        {meta}
      </div>
      {children}
    </section>
  );
}

export function UsersResults({
  query,
  basePath,
}: {
  query: UsersQuery;
  basePath: string;
}) {
  const data = useServerData(["users/users-table/UsersResults", query], () =>
    fetchUsersFn({ data: query })
  );
  if (!data) {
    return (
      <ListFrame>
        <div role="alert" className={cn(TILE, "flex items-start gap-3 p-5")}>
          <TriangleAlert
            className="mt-0.5 size-5 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-body font-medium text-foreground">
              Users couldn't load
            </p>
            <p className="text-body text-muted-foreground">
              Only accounts with the admin role can list users. If you are an
              admin, refresh the page to try again.
            </p>
          </div>
        </div>
      </ListFrame>
    );
  }

  const { rows, total } = data;
  const filtered = Boolean(query.query || query.role);

  if (rows.length === 0) {
    const empty =
      total > 0 ? (
        <EmptyNote
          icon={<SearchX />}
          title="This page is empty"
          description={`There are ${total.toLocaleString("en-IN")} matching users, on earlier pages.`}
          action={
            <ButtonLink href={toSearch(query, { page: 1 })} variant="outline">
              Go to the first page
            </ButtonLink>
          }
        />
      ) : filtered ? (
        <EmptyNote
          icon={<SearchX />}
          title="No users match"
          description={
            query.query
              ? `Nothing matches "${query.query}" by ${query.field}. Check the spelling, or search by ${query.field === "name" ? "email" : "name"} instead.`
              : "No accounts have this role."
          }
          action={
            <ButtonLink href="?" variant="outline">
              Clear search and filters
            </ButtonLink>
          }
        />
      ) : (
        <EmptyNote
          icon={<Users />}
          title="No users yet"
          description="Accounts appear here once people sign up or you add them."
          action={
            <ButtonLink href={`${basePath}/new`} variant="default">
              <UserPlus aria-hidden="true" />
              Add user
            </ButtonLink>
          }
        />
      );
    return (
      <ListFrame>
        <div className={TILE}>{empty}</div>
      </ListFrame>
    );
  }

  const from = (query.page - 1) * query.size + 1;
  const to = from + rows.length - 1;
  const pageCount = Math.max(1, Math.ceil(total / query.size));
  const summary = `Showing ${from.toLocaleString("en-IN")} to ${to.toLocaleString("en-IN")} of ${total.toLocaleString("en-IN")} users`;

  return (
    <div className="flex flex-col gap-3">
      <ListFrame
        meta={
          <p className="text-body text-muted-foreground" aria-live="polite">
            {summary}
            {query.query && (
              <>
                {" "}
                for <span className="text-foreground">"{query.query}"</span>
              </>
            )}
            {query.role && <> with the {roleLabel(query.role)} role</>}
          </p>
        }
      >
        <UserRows rows={rows} basePath={basePath} />

        <div className={cn(TILE, "hidden overflow-x-auto @2xl:block")}>
          <table className="w-full border-separate border-spacing-0 text-body">
            <caption className="sr-only">{summary}</caption>
            <thead>
              <tr>
                <SortHeader label="User" field="name" query={query} />
                <Th>Role</Th>
                <SortHeader
                  label="Department"
                  field="department"
                  query={query}
                  className="hidden @5xl:table-cell"
                />
                <Th className="hidden @3xl:table-cell">Email</Th>
                <SortHeader label="Joined" field="createdAt" query={query} />
                <Th className="w-14">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const href = `${basePath}/${row.id}`;
                return (
                  <tr
                    key={row.id}
                    className="group/row transition-colors duration-150 hover:bg-card"
                  >
                    <Td>
                      <div className="flex min-w-0 items-center gap-3">
                        <UserAvatar name={row.name} image={row.image} />
                        <div className="min-w-0">
                          <Link
                            href={href}
                            className="block truncate rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {row.name}
                          </Link>
                          <p className="truncate text-caption text-muted-foreground">
                            {row.email}
                          </p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <div className="flex flex-wrap items-center gap-1">
                        <RolePills
                          role={row.role}
                          otherRoles={row.otherRoles}
                        />
                      </div>
                    </Td>
                    <Td className="hidden @5xl:table-cell">
                      <span
                        className="text-muted-foreground"
                        title={row.department}
                      >
                        {departmentShort(row.department)}
                      </span>
                    </Td>
                    <Td className="hidden @3xl:table-cell">
                      <VerifiedPill verified={row.emailVerified} />
                    </Td>
                    <Td className="whitespace-nowrap tabular-nums text-muted-foreground">
                      {formatDate(row.createdAt)}
                    </Td>
                    <Td className="text-right">
                      <UserRowActions
                        id={row.id}
                        name={row.name}
                        email={row.email}
                        href={href}
                      />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ListFrame>

      <nav
        aria-label="Pagination"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <PageSizeSelect query={query} sizes={PAGE_SIZES} />
        <div className="flex items-center gap-2">
          <span className="text-body tabular-nums text-muted-foreground">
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
        </div>
      </nav>
    </div>
  );
}

function Th({
  children,
  className,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope="col"
      className={cn(
        "h-11 whitespace-nowrap border-b border-border px-4 text-left text-caption font-medium text-muted-foreground",
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td
      className={cn(
        "max-w-72 border-b border-border px-4 py-3 align-middle group-last/row:border-b-0",
        className
      )}
    >
      {children}
    </td>
  );
}

function SortHeader({
  label,
  field,
  query,
  className,
}: {
  label: string;
  field: UsersQuery["sort"];
  query: UsersQuery;
  className?: string;
}) {
  const active = query.sort === field;
  // Dates read newest first; text reads A to Z first.
  const firstDir = field === "createdAt" ? "desc" : "asc";
  const nextDir = active ? (query.dir === "asc" ? "desc" : "asc") : firstDir;
  const Glyph = !active
    ? ArrowUpDown
    : query.dir === "asc"
      ? ArrowUp
      : ArrowDown;
  return (
    <Th
      className={className}
      aria-sort={
        active ? (query.dir === "asc" ? "ascending" : "descending") : "none"
      }
    >
      <Link
        href={toSearch(query, { sort: field, dir: nextDir, page: 1 })}
        scroll={false}
        className={cn(
          "-ml-2 inline-flex h-8 items-center gap-1.5 rounded-md px-2 outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          active && "text-foreground"
        )}
      >
        {label}
        <Glyph className="size-3.5" aria-hidden="true" />
        <span className="sr-only">
          , sort {nextDir === "asc" ? "ascending" : "descending"}
        </span>
      </Link>
    </Th>
  );
}

function PageLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <Button variant="outline" size="icon-sm" disabled aria-label={label}>
        {children}
      </Button>
    );
  }
  return (
    <ButtonLink
      href={href}
      variant="outline"
      size="icon-sm"
      aria-label={label}
      scroll={false}
    >
      {children}
    </ButtonLink>
  );
}

function UserRows({ rows, basePath }: { rows: Row[]; basePath: string }) {
  return (
    <ul className="flex flex-col gap-1 @2xl:hidden">
      {rows.map((row) => {
        const href = `${basePath}/${row.id}`;
        return (
          <li
            key={row.id}
            className={cn(
              TILE,
              "relative flex items-start gap-3 p-3 transition-colors duration-150 has-[a:hover]:bg-muted dark:has-[a:hover]:bg-muted"
            )}
          >
            <UserAvatar name={row.name} image={row.image} />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="min-w-0">
                <Link
                  href={href}
                  className="block truncate rounded-sm font-medium text-foreground outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
                >
                  {row.name}
                </Link>
                <p className="truncate text-caption text-muted-foreground">
                  {row.email}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <RolePills role={row.role} otherRoles={row.otherRoles} />
                <VerifiedPill verified={row.emailVerified} />
              </div>
              <p className="text-caption text-muted-foreground">
                {row.department && <>{departmentShort(row.department)} · </>}
                Joined {formatDate(row.createdAt)}
              </p>
            </div>
            <div className="relative z-10 -mt-1 -mr-1">
              <UserRowActions
                id={row.id}
                name={row.name}
                email={row.email}
                href={href}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function UsersResultsSkeleton({ rows }: { rows: number }) {
  const count = Math.min(rows, 10);
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <span className="sr-only">Loading users</span>
      <div className={cn(FRAME, "flex flex-col gap-1")}>
        <div className="flex min-h-11 items-center justify-between gap-4 px-4 py-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="flex flex-col gap-1 @2xl:hidden">
          {Array.from({ length: Math.min(count, 5) }, (_, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
              key={i}
              className={cn(TILE, "flex items-start gap-3 p-3")}
            >
              <Skeleton className="size-10 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-52" />
                <Skeleton className="h-6 w-28 rounded-full" />
              </div>
            </div>
          ))}
        </div>
        <div className={cn(TILE, "hidden @2xl:block")}>
          <div className="h-11 border-b border-border" />
          {Array.from({ length: count }, (_, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
              key={i}
              className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0"
            >
              <Skeleton className="size-10 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-56" />
              </div>
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="hidden h-6 w-20 rounded-full @3xl:block" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-8 w-40" />
      </div>
    </div>
  );
}
