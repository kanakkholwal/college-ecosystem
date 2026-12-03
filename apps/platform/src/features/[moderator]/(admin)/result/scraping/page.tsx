import { ArrowLeft, RadioTower } from "lucide-react";
import type { Metadata } from "~/lib/seo";
import {
  DashboardRoot,
  PanelSkeleton,
  SectionError,
} from "@/components/application/dashboard/primitives";
import { HeaderBar } from "@/components/common/header-bar";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { ButtonLink } from "@/components/utils/link";
import { getScrapeEstimates, listScrapeTasks } from "./actions";
import { ScrapeConsole } from "./console";
import { useServerData } from "~/lib/query";

export const metadata: Metadata = { title: "Scrape results" };

type PageProps = { params: { moderator: string } };

export default function ScrapeResultsPage({ params }: PageProps) {
  const { moderator } = params;
  return (
    <DashboardRoot>
      <HeaderBar
        Icon={RadioTower}
        titleNode="Scrape results"
        descriptionNode="Fetch results from the college site for a list of students. Progress streams live and stopped tasks can be resumed."
        actionNode={
          <ButtonLink href={`/${moderator}/result`} variant="outline" size="sm">
            <ArrowLeft aria-hidden="true" />
            Result tools
          </ButtonLink>
        }
      />
      <ErrorBoundaryWithSuspense
        loadingFallback={
          <div className="flex flex-col gap-10">
            <PanelSkeleton rows={4} />
            <PanelSkeleton rows={3} />
          </div>
        }
        fallback={<SectionError what="The scraper" />}
      >
        <ConsoleLoader />
      </ErrorBoundaryWithSuspense>
    </DashboardRoot>
  );
}

function ConsoleLoader() {
  const [tasks, estimates] = useServerData(
    ["scraping/page/ConsoleLoader"],
    () => Promise.all([listScrapeTasks(), getScrapeEstimates()])
  );
  return (
    <ScrapeConsole
      initialTasks={tasks.ok ? tasks.data : []}
      historyError={tasks.ok ? null : `History is unavailable. ${tasks.error}`}
      estimates={estimates}
    />
  );
}
