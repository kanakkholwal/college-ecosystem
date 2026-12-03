import { notFound } from "@tanstack/react-router";
import { HostelOverview } from "@/components/application/hostel/hostel-overview";
import { AccessNotice } from "@/components/application/hostel/ui";
import { checkHostelManagerFn } from "~/lib/hostel-access.fn";
import { useServerData } from "~/lib/query";

export default function HostelPage({
  params,
}: {
  params: { moderator: string; slug: string };
}) {
  const { slug, moderator } = params;
  const access = useServerData(["[slug]/page/HostelPage", params], () =>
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

  return <HostelOverview hostel={access.hostel} moderator={moderator} />;
}
