import { formatDistanceToNow } from "date-fns";
import {
  Database,
  FileSpreadsheet,
  GitBranch,
  RadioTower,
  Trophy,
} from "lucide-react";
import {
  DashboardRoot,
  DashboardSection,
  SectionError,
} from "@/components/application/dashboard/primitives";
import {
  KpiCard,
  KpiGrid,
  KpiGridSkeleton,
} from "@/components/application/stats-card";
import { HeaderBar } from "@/components/common/header-bar";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { useServerData } from "~/lib/query";
import { FlaggedRecords, FlaggedSkeleton } from "./_components/flagged";
import { FRAME, LoadError } from "./_components/job-ui";
import { ResultLookup } from "./_components/lookup";
import { ResultMailer } from "./_components/mailer";
import {
  JobTile,
  RecalculateRanksJob,
  SyncBranchesJob,
} from "./_components/maintenance";
import { RESULT_KEYS, ResultToolsProvider } from "./_components/tools-context";
import { getAbnormalResults, getResultOverview } from "./actions";
import { JobTileSkeleton } from "./loading";

type PageProps = { params: { moderator: string } };

const useOverview = () =>
  useServerData(RESULT_KEYS.overview, () => getResultOverview());

export default function AdminResultPage({ params }: PageProps) {
  const base = `/${params.moderator}/result`;

  return (
    <ResultToolsProvider>
      <DashboardRoot>
        <HeaderBar
          Icon={Database}
          titleNode="Results"
          descriptionNode="Keep stored semester results complete, ranked and correct."
          actionNode={
            <>
              <ButtonLink href={`${base}/import`} variant="outline">
                <FileSpreadsheet aria-hidden="true" />
                Import freshers
              </ButtonLink>
              <ButtonLink href={`${base}/scraping`} variant="default">
                <RadioTower aria-hidden="true" />
                Scrape results
              </ButtonLink>
            </>
          }
        />

        <ErrorBoundaryWithSuspense
          loadingFallback={<KpiGridSkeleton />}
          fallback={<SectionError what="Result totals" />}
        >
          <OverviewKpis base={base} />
        </ErrorBoundaryWithSuspense>

        <div className="grid grid-cols-1 gap-10 @5xl:grid-cols-[minmax(0,1fr)_20rem] @5xl:gap-6">
          <div className="flex min-w-0 flex-col gap-10">
            <ResultLookup />
            <DashboardSection
              id="attention"
              title="Needs attention"
              description="Semester count is 2 or more away from the average for the same programme and batch, usually a partial scrape."
            >
              <ErrorBoundaryWithSuspense
                loadingFallback={<FlaggedSkeleton />}
                fallback={<SectionError what="Flagged records" />}
              >
                <FlaggedLoader />
              </ErrorBoundaryWithSuspense>
            </DashboardSection>
          </div>

          <aside
            className="flex min-w-0 flex-col gap-10"
            aria-label="Result tools"
          >
            <DashboardSection
              id="maintenance"
              title="Maintenance"
              description="Both jobs rewrite existing records."
            >
              <div className={cn(FRAME, "flex flex-col gap-1")}>
                <ErrorBoundaryWithSuspense
                  loadingFallback={<JobTileSkeleton />}
                  fallback={<SectionError what="Rank job" />}
                >
                  <RankJobTile />
                </ErrorBoundaryWithSuspense>
                <JobTile
                  icon={<GitBranch aria-hidden="true" />}
                  title="Sync branch changes"
                  description="Moves students whose courses show they changed branch."
                >
                  <SyncBranchesJob />
                </JobTile>
              </div>
            </DashboardSection>
            <DashboardSection
              id="notify"
              title="Notify students"
              description="Email students that new results are up."
            >
              <ResultMailer />
            </DashboardSection>
          </aside>
        </div>
      </DashboardRoot>
    </ResultToolsProvider>
  );
}

function OverviewKpis({ base }: { base: string }) {
  const res = useOverview();
  if (!res.ok) {
    return (
      <LoadError
        what="Result totals"
        reason={res.error}
        queryKey={RESULT_KEYS.overview}
      />
    );
  }
  const overview = res.data;
  return (
    <KpiGrid label="Result totals">
      <KpiCard
        label="Stored results"
        value={overview.total}
        hint={
          overview.lastUpdatedAt
            ? `Last change ${formatDistanceToNow(new Date(overview.lastUpdatedAt), { addSuffix: true })}`
            : "No records yet"
        }
      />
      <KpiCard
        label="Batches"
        value={overview.batches}
        hint="Distinct batch years"
      />
      <KpiCard
        label="Branches"
        value={overview.branches}
        hint="Distinct branch names"
      />
      <KpiCard
        label="With a failed course"
        value={overview.withFailedCourse}
        hint="Scrape this backlog list"
        href={`${base}/scraping?list=has_backlog`}
      />
    </KpiGrid>
  );
}

function RankJobTile() {
  const res = useOverview();
  return (
    <JobTile
      icon={<Trophy aria-hidden="true" />}
      title="Recalculate ranks"
      description="Rebuilds college, batch, branch and class ranks from the latest CGPI."
    >
      <RecalculateRanksJob total={res.ok ? res.data.total : null} />
    </JobTile>
  );
}

function FlaggedLoader() {
  const res = useServerData(RESULT_KEYS.flagged, () => getAbnormalResults());
  if (!res.ok) {
    return (
      <LoadError
        what="Flagged records"
        reason={res.error}
        queryKey={RESULT_KEYS.flagged}
      />
    );
  }
  return <FlaggedRecords records={res.data} />;
}
