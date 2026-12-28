import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { KpiCard, KpiGrid } from "@/components/application/stats-card";
import { users_CountAndGrowth } from "~/actions/dashboard.admin";
import { auth } from "~/auth";
import { ROLES_ENUMS } from "~/constants";
import { useServerData } from "~/lib/query";

// listUsers reports the filtered total, so a one-row page is a cheap count.
const countUsersFn = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const headers = getRequest().headers;
    const count = async (
      filterField: string,
      filterValue: string | boolean
    ) => {
      const res = await auth.api.listUsers({
        headers,
        query: { limit: 1, filterField, filterOperator: "eq", filterValue },
      });
      return res.total ?? 0;
    };
    const [admins, unverified] = await Promise.all([
      count("role", ROLES_ENUMS.ADMIN),
      count("emailVerified", false),
    ]);
    return { admins, unverified };
  } catch (error) {
    console.error("Counting users failed:", error);
    return null;
  }
});

export function UsersSummary({ basePath }: { basePath: string }) {
  const [growth, counts] = useServerData(["users/users-summary"], () =>
    Promise.all([users_CountAndGrowth("last_week"), countUsersFn()])
  );
  const start = new Date(growth.periodStart).getTime();
  const trend = growth.graphData
    .filter((point) => new Date(point.timestamp).getTime() >= start)
    .map((point) => point.count);
  const previous = growth.previousPeriodCount;

  return (
    <KpiGrid label="Accounts at a glance">
      <KpiCard
        label="Total accounts"
        value={growth.totalUsers}
        hint="All accounts, all time"
      />
      <KpiCard
        label="New this week"
        value={growth.currentPeriodCount}
        delta={
          previous > 0
            ? { value: growth.growthPercent, unit: "%", period: "vs last week" }
            : { value: growth.currentPeriodCount, period: "vs last week" }
        }
        trend={trend}
      />
      <KpiCard
        label="Admins"
        value={counts?.admins ?? null}
        hint="Can manage every account"
        href={`${basePath}?role=${ROLES_ENUMS.ADMIN}`}
      />
      <KpiCard
        label="Email not verified"
        value={counts?.unverified ?? null}
        hint="Haven't confirmed their address"
      />
    </KpiGrid>
  );
}
