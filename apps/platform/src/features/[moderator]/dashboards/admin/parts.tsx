import { cn } from "@/lib/utils";
import type { ActivityUser, ActivityUserFull } from "~/actions/dashboard.admin";
import { roleLabel } from "../../(admin)/users/shared";
import { istDateTime, METHOD_LABEL, providerLabel, timeAgo } from "./format";

export function RelativeTime({
  value,
  className,
}: {
  value: Date | string;
  className?: string;
}) {
  return (
    <time
      dateTime={new Date(value).toISOString()}
      title={istDateTime(value)}
      // Server and browser clocks can straddle a minute boundary.
      suppressHydrationWarning
      className={cn(
        "text-caption tabular-nums text-muted-foreground",
        className
      )}
    >
      {timeAgo(value)}
    </time>
  );
}

export function UserFacts({
  user,
  full,
}: {
  user: ActivityUser;
  full: ActivityUserFull;
}) {
  const roles = [user.role, ...user.otherRoles.filter((r) => r !== user.role)];
  return (
    <>
      <Fact label="Email" value={full.email} breakAll />
      <Fact label="Department" value={full.department} />
      <Fact label="Roles" value={roles.map(roleLabel).join(", ")} />
      <Fact
        label="Sign-up method"
        value={
          full.providers.length > 0
            ? `${METHOD_LABEL[user.method]} (${full.providers.map(providerLabel).join(", ")})`
            : METHOD_LABEL[user.method]
        }
      />
    </>
  );
}

export function DetailGrid({
  children,
  divided = true,
}: {
  children: React.ReactNode;
  /** Hairline above, for a grid that follows a row header in the same tile. */
  divided?: boolean;
}) {
  return (
    <dl
      className={cn(
        "mx-3 grid grid-cols-1 gap-x-6 gap-y-2 py-3 @lg:grid-cols-2",
        divided && "border-t border-border"
      )}
    >
      {children}
    </dl>
  );
}

export function Fact({
  label,
  value,
  wide,
  breakAll,
}: {
  label: string;
  value: string;
  wide?: boolean;
  breakAll?: boolean;
}) {
  return (
    <div className={cn("min-w-0", wide && "@lg:col-span-2")}>
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className={cn("text-body text-foreground", breakAll && "break-all")}>
        {value}
      </dd>
    </div>
  );
}
