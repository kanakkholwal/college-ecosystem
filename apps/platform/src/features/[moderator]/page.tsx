import { DashboardTemplate } from "./dashboards";

interface Props {
  params: { moderator: string };
  searchParams: Record<string, string | undefined>;
}

export default function ModeratorDashboard({ params, searchParams }: Props) {
  return (
    <DashboardTemplate
      user_role={params.moderator}
      searchParams={searchParams}
    />
  );
}
