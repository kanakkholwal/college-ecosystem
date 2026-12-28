import { notFound } from "@tanstack/react-router";
import { HostelOverviewBody } from "@/components/application/hostel/hostel-overview";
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
  if (!access.ok) throw notFound();

  return (
    <HostelOverviewBody
      hostel={access.hostel}
      base={`/${moderator}/h/${slug}`}
    />
  );
}
