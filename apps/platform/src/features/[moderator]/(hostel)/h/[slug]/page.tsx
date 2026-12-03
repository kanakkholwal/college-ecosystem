import { notFound } from "@tanstack/react-router";
import { HostelOverview } from "@/components/application/hostel/hostel-overview";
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
  if (!access.ok) throw notFound();

  return <HostelOverview hostel={access.hostel} moderator={moderator} />;
}
