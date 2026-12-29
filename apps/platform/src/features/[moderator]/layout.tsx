import AdUnit from "@/components/common/adsense";
import { DashboardShell } from "@/components/site/dashboard-shell";
import type { Session } from "~/auth";

interface DashboardLayoutProps {
  children: React.ReactNode;
  moderator: string;
  session: Session;
}

export default function DashboardLayout({
  children,
  moderator,
  session,
}: DashboardLayoutProps) {
  return (
    <DashboardShell
      user={session.user}
      moderator={moderator}
      impersonatedBy={session.session.impersonatedBy}
    >
      <div className="mx-auto w-full max-w-(--max-app-width) px-4 pt-4 pb-12 md:px-6 md:pt-6">
        {children}
        {/* Ads trail the content so they never push the page's primary view down. */}
        <aside
          aria-label="Advertisement"
          className="mt-12 grid gap-4 xl:grid-cols-2"
        >
          <AdUnit
            adSlot="display-horizontal"
            key="dashboard-top"
            house={false}
          />
          <AdUnit adSlot="display-horizontal" key="dashboard-bottom" />
        </aside>
      </div>
    </DashboardShell>
  );
}
