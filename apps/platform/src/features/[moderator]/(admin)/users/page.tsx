import { UserPlus } from "lucide-react";
import { Suspense } from "react";
import {
  DashboardHeader,
  SectionError,
} from "@/components/application/dashboard/primitives";
import { KpiGridSkeleton } from "@/components/application/stats-card";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { ButtonLink } from "@/components/utils/link";
import { FacultyRefreshButton } from "./faculty-refresh";
import { parseUsersQuery } from "./shared";
import { UsersToolbar } from "./users-controls";
import { UsersSummary } from "./users-summary";
import { UsersResults, UsersResultsSkeleton } from "./users-table";

interface PageProps {
  params: { moderator: string };
  searchParams: Record<string, string | string[] | undefined>;
}

export default function UsersPage({ params, searchParams }: PageProps) {
  const query = parseUsersQuery(searchParams);
  const basePath = `/${params.moderator}/users`;

  return (
    <div className="@container flex w-full flex-col gap-8">
      <DashboardHeader
        title="Users"
        context="Find accounts, check their access and open a user to manage it."
        actions={
          <>
            <FacultyRefreshButton />
            <ButtonLink href={`${basePath}/new`} variant="default">
              <UserPlus aria-hidden="true" />
              Add user
            </ButtonLink>
          </>
        }
      />

      <ErrorBoundaryWithSuspense
        loadingFallback={<KpiGridSkeleton />}
        fallback={<SectionError what="Account totals" />}
      >
        <UsersSummary basePath={basePath} />
      </ErrorBoundaryWithSuspense>

      <div className="flex flex-col gap-3">
        <UsersToolbar query={query} />
        <Suspense
          key={JSON.stringify(query)}
          fallback={<UsersResultsSkeleton rows={query.size} />}
        >
          <UsersResults query={query} basePath={basePath} />
        </Suspense>
      </div>
    </div>
  );
}
