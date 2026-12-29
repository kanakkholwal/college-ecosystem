import { useQuery } from "@tanstack/react-query";
import { ArrowRight, UserCog } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import {
  getUserActivityDetail,
  type SignInRow,
} from "~/actions/dashboard.admin";
import { Link } from "~/lib/router";
import {
  PILL,
  RolePills,
  UserAvatar,
  VerifiedPill,
} from "../../(admin)/users/ui";
import { istDateTime } from "./format";
import { DetailGrid, Fact, RelativeTime, UserFacts } from "./parts";
import { deviceLabel } from "./user-agent";

export function ActivityDrawer({
  userId,
  open,
  onOpenChange,
  role,
}: {
  userId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: string;
}) {
  const desktop = useMediaQuery("(min-width: 768px)", {
    initializeWithValue: false,
  });

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      direction={desktop ? "right" : "bottom"}
    >
      <DrawerContent className="px-5 data-[vaul-drawer-direction=right]:w-md">
        <DrawerClose />
        {userId && <DrawerBody userId={userId} role={role} />}
      </DrawerContent>
    </Drawer>
  );
}

function DrawerBody({ userId, role }: { userId: string; role: string }) {
  const { data, isPending, isError } = useQuery({
    queryKey: ["dashboards/admin.dashboard/user-activity", userId],
    queryFn: () => getUserActivityDetail(userId),
  });

  if (isPending) return <DrawerSkeleton />;
  if (isError || !data)
    return (
      <DrawerHeader>
        <DrawerTitle>
          {isError ? "Couldn't load this person" : "Account not found"}
        </DrawerTitle>
        <DrawerDescription>
          {isError
            ? "Close the panel and try again."
            : "It may have been deleted since the list loaded."}
        </DrawerDescription>
      </DrawerHeader>
    );

  const { user, sessions, totalSessions } = data;
  return (
    <div className="@container flex flex-col gap-6">
      <DrawerHeader className="flex-row items-center gap-3">
        <UserAvatar name={user.name} image={user.image} size="xl" />
        <div className="min-w-0">
          <DrawerTitle className="truncate text-heading-sm">
            {user.name}
          </DrawerTitle>
          <DrawerDescription className="truncate text-body">
            @{user.username}
          </DrawerDescription>
        </div>
      </DrawerHeader>

      <div className="flex flex-wrap gap-1.5">
        <RolePills role={user.role} otherRoles={user.otherRoles} limit={4} />
        <VerifiedPill verified={user.emailVerified} long />
      </div>

      <div className="rounded-2xl bg-card p-1">
        <div className="rounded-xl bg-background dark:bg-popover">
          <DetailGrid divided={false}>
            <UserFacts user={user} full={user} />
            <Fact label="Joined" value={istDateTime(user.createdAt)} />
            <Fact
              label="Sessions"
              value={totalSessions.toLocaleString("en-IN")}
            />
          </DetailGrid>
        </div>
      </div>

      <section aria-labelledby="drawer-sessions-heading">
        <h3
          id="drawer-sessions-heading"
          className="mb-3 text-body font-medium text-foreground"
        >
          {sessions.length < totalSessions
            ? `Last ${sessions.length} sessions`
            : "Sessions"}
        </h3>
        {sessions.length === 0 ? (
          <p className="rounded-2xl bg-card px-4 py-6 text-center text-body text-muted-foreground">
            Never signed in.
          </p>
        ) : (
          <ul className="flex flex-col gap-1 rounded-2xl bg-card p-1">
            {sessions.map((session) => (
              <SessionTile key={session.id} session={session} />
            ))}
          </ul>
        )}
      </section>

      <DrawerFooter className="pt-0">
        <Link
          href={`/${role}/users/${user.id}`}
          className={cn(buttonVariants({ variant: "default" }), "w-full")}
        >
          Open user page
          <ArrowRight aria-hidden="true" />
        </Link>
      </DrawerFooter>
    </div>
  );
}

function SessionTile({ session }: { session: SignInRow }) {
  const full = session.full;
  const status = session.online
    ? { word: "Online", tone: "text-success" }
    : session.active
      ? { word: "Active", tone: "text-foreground" }
      : { word: "Expired", tone: "text-muted-foreground" };
  return (
    <li className="rounded-xl bg-background dark:bg-popover">
      <div className="flex flex-wrap items-center gap-2 px-3 pt-2.5">
        <span className="min-w-0 flex-1 truncate text-body font-medium text-foreground">
          {deviceLabel(session)}
        </span>
        <span className={cn(PILL, status.tone)}>{status.word}</span>
        {session.impersonated && (
          <span className={cn(PILL, "text-warning")}>
            <UserCog aria-hidden="true" />
            Impersonated
          </span>
        )}
        <RelativeTime value={session.createdAt} />
      </div>
      {full && (
        <DetailGrid>
          <Fact label="Signed in" value={istDateTime(session.createdAt)} />
          <Fact label="Last active" value={istDateTime(session.lastActiveAt)} />
          <Fact
            label={session.active ? "Expires" : "Expired"}
            value={istDateTime(full.expiresAt)}
          />
          <Fact label="IP address" value={full.ipAddress ?? "Not recorded"} />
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
      )}
    </li>
  );
}

function DrawerSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <DrawerTitle className="sr-only">Loading activity</DrawerTitle>
      <div className="flex items-center gap-3">
        <Skeleton className="size-14 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
      <Skeleton className="h-6 w-48 rounded-full" />
      <div className="rounded-2xl bg-card p-1">
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
      <div className="flex flex-col gap-1 rounded-2xl bg-card p-1">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
