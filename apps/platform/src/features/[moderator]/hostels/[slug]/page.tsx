import { ArrowRight } from "lucide-react";
import { notFound } from "@tanstack/react-router";
import { DashboardSection } from "@/components/application/dashboard/primitives";
import {
  HostelOverviewBody,
  StaffSection,
} from "@/components/application/hostel/hostel-overview";
import {
  AccessNotice,
  FactList,
  HOSTEL_KIND,
} from "@/components/application/hostel/ui";
import { HostelWorkspaceHeader } from "@/components/application/hostel/workspace";
import { ButtonLink } from "@/components/utils/link";
import { checkHostelManagerFn } from "~/lib/hostel-access.fn";
import { useServerData } from "~/lib/query";

export default function HostelPage({
  params,
}: {
  params: { moderator: string; slug: string };
}) {
  const { slug, moderator } = params;
  const access = useServerData(["hostel-manager", slug], () =>
    checkHostelManagerFn({ data: slug })
  );
  if (!access.ok) {
    if (access.status === 404) throw notFound();
    return (
      <AccessNotice
        title="You can't open this hostel"
        description={access.error}
      />
    );
  }
  const { hostel } = access;
  const base = `/${moderator}/h/${slug}`;

  return (
    <div className="@container flex flex-col gap-10">
      <HostelWorkspaceHeader
        hostel={hostel}
        moderator={moderator}
        nav={false}
        actions={
          <ButtonLink href={base} variant="default">
            Open workspace
            <ArrowRight aria-hidden="true" />
          </ButtonLink>
        }
      />
      <HostelOverviewBody
        hostel={hostel}
        base={base}
        side={
          <>
            <DashboardSection id="facts" title="Details">
              <FactList
                label="Hostel details"
                items={[
                  {
                    label: "Type",
                    value: HOSTEL_KIND[hostel.gender]?.long ?? "Hostel",
                  },
                  {
                    label: "Warden",
                    value: hostel.warden?.name || "Not assigned",
                  },
                  {
                    label: "Other staff",
                    value: hostel.administrators?.length ?? 0,
                  },
                  {
                    label: "Slug",
                    value: <span className="font-mono">{hostel.slug}</span>,
                  },
                ]}
              />
            </DashboardSection>
            <StaffSection hostel={hostel} />
          </>
        }
      />
    </div>
  );
}
