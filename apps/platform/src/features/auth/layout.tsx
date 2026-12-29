import { CalendarDays, ChartLine, Megaphone, School } from "lucide-react";
import { CampusGate } from "@/components/illustrations/campus-gate";
import { ApplicationInfo } from "@/components/logo";
import { TiltedChip } from "@/components/site/sections";
import { Link } from "~/lib/router";
import { appConfig, orgConfig } from "~/project.config";

type LayoutProps = Readonly<{
  children: React.ReactNode;
}>;

const PERKS = [
  { icon: ChartLine, label: "Results and CGPI trends" },
  { icon: CalendarDays, label: "Your timetable and calendar" },
  { icon: School, label: "Free classrooms right now" },
  { icon: Megaphone, label: "Announcements and Spaces" },
] as const;

export default function AuthLayout({ children }: LayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-body focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>
      <header className="mx-auto flex w-full max-w-6xl items-center px-4 py-4 md:px-6">
        <Link
          href="/"
          aria-label={`${appConfig.name} home`}
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <ApplicationInfo />
        </Link>
      </header>

      <main
        id="main"
        className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 pb-6 md:px-6 lg:grid-cols-[28rem_minmax(0,1fr)] lg:gap-16 xl:gap-24"
      >
        <div className="mx-auto flex w-full max-w-md flex-col justify-center gap-6 py-2 lg:mx-0">
          {children}
          <p className="text-caption text-muted-foreground">
            By continuing you agree to the{" "}
            <Link
              href="/terms"
              className="text-foreground underline underline-offset-4 hover:text-primary"
            >
              Terms
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy-policy"
              className="text-foreground underline underline-offset-4 hover:text-primary"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>

        <aside className="hidden flex-col justify-center gap-6 rounded-2xl bg-card p-8 lg:flex">
          <CampusGate className="mx-auto max-w-60" />
          <div className="flex flex-col items-start gap-4">
            <TiltedChip className="bg-background">
              {orgConfig.mailSuffix} accounts
            </TiltedChip>
            <p className="text-balance text-heading-sm font-medium text-foreground">
              One college account for
              <br />
              <span className="text-primary">your whole campus day</span>
            </p>
            <p className="max-w-md text-pretty text-body text-muted-foreground">
              Sign in once with the {orgConfig.shortName} email you already
              have.
            </p>
            <ul className="grid w-full gap-1 sm:grid-cols-2">
              {PERKS.map(({ icon: PerkIcon, label }) => (
                <li
                  key={label}
                  className="flex items-center gap-2.5 rounded-xl bg-background px-3 py-2.5 text-body text-foreground shadow-(--surface-shadow) dark:bg-popover"
                >
                  <PerkIcon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </main>
    </div>
  );
}
