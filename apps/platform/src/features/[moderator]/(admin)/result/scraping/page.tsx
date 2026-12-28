import { ArrowLeft, RadioTower } from "lucide-react";
import {
  DashboardRoot,
  SectionError,
} from "@/components/application/dashboard/primitives";
import { HeaderBar } from "@/components/common/header-bar";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { ButtonLink } from "@/components/utils/link";
import { useServerData } from "~/lib/query";
import { getScrapeEstimates, listScrapeTasks } from "./actions";
import { ScrapeConsole } from "./console";
import { ScrapeConsoleSkeleton } from "./loading";

type PageProps = {
  params: { moderator: string };
  searchParams?: { list?: string };
};

export default function ScrapeResultsPage({ params, searchParams }: PageProps) {
  const { moderator } = params;
  return (
    <DashboardRoot>
      <HeaderBar
        Icon={RadioTower}
        titleNode="Scrape results"
        descriptionNode="Fetch results from the college site for a list of students. It runs on a background queue; stopped tasks can be resumed."
        actionNode={
          <ButtonLink href={`/${moderator}/result`} variant="outline">
            <ArrowLeft aria-hidden="true" />
            Result tools
          </ButtonLink>
        }
      />
      <ErrorBoundaryWithSuspense
        loadingFallback={<ScrapeConsoleSkeleton />}
        fallback={<SectionError what="The scraper" />}
      >
        <ConsoleLoader initialList={searchParams?.list} />
      </ErrorBoundaryWithSuspense>
    </DashboardRoot>
  );
}

function ConsoleLoader({ initialList }: { initialList?: string }) {
  const [tasks, estimates] = useServerData(
    ["scraping/page/ConsoleLoader"],
    () => Promise.all([listScrapeTasks(), getScrapeEstimates()])
  );
  return (
    <ScrapeConsole
      initialTasks={tasks.ok ? tasks.data : []}
      historyError={tasks.ok ? null : `History is unavailable. ${tasks.error}`}
      estimates={estimates}
      initialList={initialList}
    />
  );
}
