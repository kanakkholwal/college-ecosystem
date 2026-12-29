import GithubRepoButtons from "@/components/common/github";
import { Link } from "~/lib/router";
import { appConfig, orgConfig } from "~/project.config";

const linkClass =
  "rounded-sm outline-none transition-colors duration-(--duration-fast) hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring";

/** Campus pages are tools inside the sidebar shell: a disclaimer, legal links and the repo, no link columns. */
export function CampusFooter() {
  return (
    <footer className="mx-auto mt-auto w-full max-w-(--max-app-width) px-4 pt-10 pb-24 md:px-6 md:pb-20">
      <div className="flex flex-col gap-4 border-border/60 border-t pt-5 text-caption text-muted-foreground lg:flex-row lg:items-center lg:justify-between">
        <p className="text-pretty">
          Unofficial student project. Data comes from{" "}
          <a
            href={orgConfig.website}
            target="_blank"
            rel="noopener noreferrer"
            className={`${linkClass} underline underline-offset-4`}
          >
            {orgConfig.domain}
          </a>{" "}
          and can lag behind it.
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
            <a
              href={`${appConfig.githubRepo}/issues/new`}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              Report a problem
            </a>
            <Link href="/privacy-policy" className={linkClass}>
              Privacy
            </Link>
            <Link href="/terms" className={linkClass}>
              Terms
            </Link>
          </nav>
          <GithubRepoButtons />
        </div>
      </div>
    </footer>
  );
}
