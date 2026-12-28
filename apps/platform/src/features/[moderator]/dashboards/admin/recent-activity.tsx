import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import {
  Laptop,
  LogIn,
  MonitorSmartphone,
  Smartphone,
  UserCog,
  UserPlus,
} from "lucide-react";
import { Suspense, useState, useTransition } from "react";
import {
  EmptyNote,
  SectionError,
} from "@/components/application/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ErrorBoundaryWithSuspense } from "@/components/utils/error-boundary";
import { cn } from "@/lib/utils";
import {
  type ActivityUser,
  getOnlineNow,
  getRecentSignIns,
  getRecentSignUps,
  type SignInRow,
  type SignUpRow,
} from "~/actions/dashboard.admin";
import { useServerData } from "~/lib/query";
import { usePathname, useRouter, useSearchParams } from "~/lib/router";
import type { TimeInterval } from "~/utils/process";
import { PILL, RolePills, UserAvatar } from "../../(admin)/users/ui";
import { ActivityDrawer } from "./activity-drawer";
import { istDateTime, METHOD_LABEL } from "./format";
import { DetailGrid, Fact, RelativeTime, UserFacts } from "./parts";
import { deviceLabel } from "./user-agent";

const FRAME = "rounded-2xl bg-card p-1";
const TILE = "rounded-xl bg-background dark:bg-popover";
const PAGE_SIZE = 10;

type Tab = "signins" | "signups";

export function RecentActivity({
  period,
  periodCopy,
  full,
  role,
}: {
  period: TimeInterval;
  periodCopy: string;
  full: boolean;
  role: string;
}) {
  const [tab, setTab] = useState<Tab>("signins");
  const [online, setOnline] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const open = (userId: string) => {
    setSelected(userId);
    setDrawerOpen(true);
  };

  return (
    <section aria-labelledby="recent-activity-heading" className="@container">
      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next as Tab)}
        variant="segment"
        size="sm"
        className={FRAME}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h2
              id="recent-activity-heading"
              className="text-body-lg font-medium text-foreground"
            >
              Recent activity
            </h2>
            <p className="text-caption text-muted-foreground">
              Who signed in or joined in {periodCopy}. Select a person for their
              sessions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <DetailsSwitch full={full} />
            <TabsList>
              <TabsTrigger value="signins">Sign-ins</TabsTrigger>
              <TabsTrigger value="signups">Sign-ups</TabsTrigger>
            </TabsList>
          </div>
        </div>
        <TabsContent value="signins" className="mt-0 flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2">
            <ToggleGroup
              variant="segmented"
              size="sm"
              label="Which sign-ins"
              value={online ? "online" : "period"}
              onValueChange={(next) => setOnline(next === "online")}
            >
              <ToggleGroupItem value="period">In this period</ToggleGroupItem>
              <ToggleGroupItem value="online">
                Online now
                <Suspense fallback={null}>
                  <OnlineCount />
                </Suspense>
              </ToggleGroupItem>
            </ToggleGroup>
            {online && (
              <p className="text-caption text-muted-foreground">
                Signed in or refreshed a session in the last 15 minutes.
              </p>
            )}
          </div>
          {tab === "signins" && (
            <ErrorBoundaryWithSuspense
              loadingFallback={<ActivityRowsSkeleton />}
              fallback={<SectionError what="Recent sign-ins" />}
            >
              <SignInList
                period={period}
                full={full}
                online={online}
                onSelect={open}
              />
            </ErrorBoundaryWithSuspense>
          )}
        </TabsContent>
        <TabsContent value="signups" className="mt-0 flex flex-col gap-1">
          {tab === "signups" && (
            <ErrorBoundaryWithSuspense
              loadingFallback={<ActivityRowsSkeleton />}
              fallback={<SectionError what="Recent sign-ups" />}
            >
              <SignUpList period={period} full={full} onSelect={open} />
            </ErrorBoundaryWithSuspense>
          )}
        </TabsContent>
      </Tabs>
      <ActivityDrawer
        userId={selected}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        role={role}
      />
    </section>
  );
}

/** Lives in `?details=full` so a reload or a shared link keeps the view. */
function DetailsSwitch({ full }: { full: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  return (
    <Switch
      size="sm"
      label="Full details"
      checked={full}
      onCheckedChange={(checked) => {
        const params = new URLSearchParams(searchParams.toString());
        if (checked) params.set("details", "full");
        else params.delete("details");
        const qs = params.toString();
        startTransition(() => {
          router.replace(qs ? `${pathname}?${qs}` : pathname, {
            scroll: false,
          });
        });
      }}
    />
  );
}

function OnlineCount() {
  const { users } = useServerData(
    ["dashboards/admin.dashboard/online-now"],
    getOnlineNow
  );
  return (
    <span className="tabular-nums text-muted-foreground">
      {users.toLocaleString("en-IN")}
    </span>
  );
}

function usePagedActivity<T>(
  key: readonly unknown[],
  fetchPage: (offset: number) => Promise<{
    rows: T[];
    nextOffset: number | null;
  }>
) {
  const query = useSuspenseInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset ?? undefined,
  });
  return { ...query, rows: query.data.pages.flatMap((p) => p.rows) };
}

function SignInList({
  period,
  full,
  online,
  onSelect,
}: {
  period: TimeInterval;
  full: boolean;
  online: boolean;
  onSelect: (userId: string) => void;
}) {
  const details = full ? "full" : "compact";
  const query = usePagedActivity(
    ["dashboards/admin.dashboard/recent-sign-ins", period, details, online],
    (offset) =>
      getRecentSignIns({ period, details, online, offset, limit: PAGE_SIZE })
  );

  if (query.rows.length === 0)
    return (
      <EmptyNote
        icon={<LogIn />}
        title={online ? "Nobody is online right now" : "No sign-ins yet"}
        description={
          online
            ? "People appear here for 15 minutes after they sign in."
            : "Try a longer period."
        }
        className="py-8"
      />
    );

  return (
    <>
      <ul aria-label="Recent sign-ins" className="flex flex-col gap-1">
        {query.rows.map((row) => (
          <li key={row.id} className={TILE}>
            <RowButton
              user={row.user}
              onSelect={onSelect}
              meta={<DeviceMeta row={row} />}
              pills={
                <>
                  {row.online && (
                    <span className={cn(PILL, "text-success")}>
                      <span
                        className="size-1.5 rounded-full bg-success"
                        aria-hidden="true"
                      />
                      Online
                    </span>
                  )}
                  {row.impersonated && (
                    <span className={cn(PILL, "text-warning")}>
                      <UserCog aria-hidden="true" />
                      Impersonated
                    </span>
                  )}
                </>
              }
              at={row.createdAt}
            />
            {row.full && <SignInDetails row={row} full={row.full} />}
          </li>
        ))}
      </ul>
      <ShowMore query={query} />
    </>
  );
}

function SignUpList({
  period,
  full,
  onSelect,
}: {
  period: TimeInterval;
  full: boolean;
  onSelect: (userId: string) => void;
}) {
  const details = full ? "full" : "compact";
  const query = usePagedActivity(
    ["dashboards/admin.dashboard/recent-sign-ups", period, details],
    (offset) => getRecentSignUps({ period, details, offset, limit: PAGE_SIZE })
  );

  if (query.rows.length === 0)
    return (
      <EmptyNote
        icon={<UserPlus />}
        title="No sign-ups in this period"
        description="Try a longer period."
        className="py-8"
      />
    );

  return (
    <>
      <ul aria-label="Recent sign-ups" className="flex flex-col gap-1">
        {query.rows.map((row: SignUpRow) => (
          <li key={row.user.id} className={TILE}>
            <RowButton
              user={row.user}
              onSelect={onSelect}
              meta={
                <span className="truncate">
                  {full ? row.full?.user.email : row.user.emailLocal}
                  <span aria-hidden="true"> · </span>
                  {METHOD_LABEL[row.user.method]}
                </span>
              }
              at={row.createdAt}
            />
            {row.full && (
              <DetailGrid>
                <UserFacts user={row.user} full={row.full.user} />
                <Fact label="Joined" value={istDateTime(row.createdAt)} />
              </DetailGrid>
            )}
          </li>
        ))}
      </ul>
      <ShowMore query={query} />
    </>
  );
}

function RowButton({
  user,
  meta,
  pills,
  at,
  onSelect,
}: {
  user: ActivityUser;
  meta: React.ReactNode;
  pills?: React.ReactNode;
  at: Date;
  onSelect: (userId: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(user.id)}
      aria-label={`${user.name}, open activity`}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      <UserAvatar name={user.name} image={user.image} size="default" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-body font-medium text-foreground">
            {user.name}
          </span>
          <span className="hidden truncate text-caption text-muted-foreground @md:inline">
            @{user.username}
          </span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-caption text-muted-foreground">
          {meta}
        </span>
      </span>
      <span className="hidden shrink-0 items-center gap-1.5 @xl:flex">
        {pills}
        <RolePills role={user.role} otherRoles={user.otherRoles} limit={0} />
      </span>
      <RelativeTime value={at} className="shrink-0" />
    </button>
  );
}

function DeviceMeta({ row }: { row: SignInRow }) {
  const Icon =
    row.browser || row.os
      ? row.mobile
        ? Smartphone
        : Laptop
      : MonitorSmartphone;
  return (
    <>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{deviceLabel(row)}</span>
    </>
  );
}

function SignInDetails({
  row,
  full,
}: {
  row: SignInRow;
  full: NonNullable<SignInRow["full"]>;
}) {
  return (
    <DetailGrid>
      <UserFacts user={row.user} full={full.user} />
      <Fact label="IP address" value={full.ipAddress ?? "Not recorded"} />
      <Fact label="Signed in" value={istDateTime(row.createdAt)} />
      <Fact label="Last active" value={istDateTime(row.lastActiveAt)} />
      <Fact
        label={row.active ? "Expires" : "Expired"}
        value={istDateTime(full.expiresAt)}
      />
      {full.impersonatedBy && (
        <Fact label="Impersonated by" value={full.impersonatedBy} />
      )}
      <Fact
        label="User agent"
        value={full.userAgent ?? "Not recorded"}
        wide
        breakAll
      />
    </DetailGrid>
  );
}

function ShowMore({
  query,
}: {
  query: {
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => unknown;
  };
}) {
  if (!query.hasNextPage) return null;
  return (
    <div className="flex justify-center py-1">
      <Button
        variant="ghost"
        size="sm"
        loading={query.isFetchingNextPage}
        loadingLabel="Loading more"
        onClick={() => query.fetchNextPage()}
      >
        Show more
      </Button>
    </div>
  );
}

export function ActivityRowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul aria-hidden="true" className="flex flex-col gap-1">
      {Array.from({ length: rows }, (_, i) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
          key={i}
          className={cn(TILE, "flex items-center gap-3 px-3 py-2.5")}
        >
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-3 w-28 max-w-full" />
          </div>
          <Skeleton className="hidden h-6 w-16 rounded-full @xl:block" />
          <Skeleton className="h-3 w-14" />
        </li>
      ))}
    </ul>
  );
}
