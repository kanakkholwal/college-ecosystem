import { ButtonLink } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { ChevronLeft } from "lucide-react";
import { notFound } from "@tanstack/react-router";
import {
  type AdminSessionRow,
  getUser,
  getUserSessions,
} from "~/actions/dashboard.admin";
import { getHostels } from "~/actions/hostel.core";
import { getSessionFn } from "~/lib/session";
import { FRAME, formatDate, TILE } from "../shared";
import { PILL, RolePills, UserAvatar, VerifiedPill } from "../ui";
import { UserActionsMenu } from "./actions-menu";
import { CopyButton, UserAccessForm } from "./components";
import { UserSessions } from "./sessions";
import { useServerData } from "~/lib/query";
import { Suspense } from "react";
import UserDetailLoading from "./loading";

interface PageProps {
  params: { moderator: string; id: string };
}
export default function UserDetailPage(props: PageProps) {
  return (
    <Suspense fallback={<UserDetailLoading />}>
      <UserDetail {...props} />
    </Suspense>
  );
}

function UserDetail({ params }: PageProps) {
  const { moderator, id } = params;
  const [user, hostelRes, sessions, viewer] = useServerData(
    ["[id]/page/UserDetailPage", params],
    () =>
      Promise.all([
        getUser(id),
        getHostels(),
        getUserSessions(id).catch((): AdminSessionRow[] | null => null),
        getSessionFn(),
      ])
  );

  if (!user) throw notFound();

  const basePath = `/${moderator}/users`;
  const hostels = (hostelRes.ok ? hostelRes.data : []).map((hostel) => ({
    id: hostel._id,
    name: hostel.name,
  }));
  const hostelName =
    hostels.find((hostel) => hostel.id === user.hostelId)?.name ??
    "Not a resident";
  const isSelf = viewer?.user.id === user.id;

  return (
    <div className="@container flex w-full flex-col gap-8">
      <div className="flex flex-col gap-3">
        {/* The top bar's breadcrumb covers this from sm up. */}
        <ButtonLink
          href={basePath}
          variant="ghost"
          size="sm"
          className="-ml-3 w-fit text-muted-foreground sm:hidden"
        >
          <ChevronLeft aria-hidden="true" />
          All users
        </ButtonLink>
        <header className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            <UserAvatar name={user.name} image={user.image} size="xl" />
            <div className="flex min-w-0 flex-col gap-2">
              <div className="min-w-0 space-y-1">
                <h1 className="text-balance break-words text-heading-sm font-medium text-foreground @2xl:text-heading">
                  {user.name}
                </h1>
                <p className="flex flex-wrap items-center gap-x-2 text-body text-muted-foreground">
                  <span className="font-mono">@{user.username}</span>
                  <span aria-hidden="true">·</span>
                  <span className="break-all">{user.email}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <RolePills
                  role={user.role}
                  otherRoles={user.other_roles ?? []}
                  limit={4}
                />
                <VerifiedPill verified={user.emailVerified} long />
                {isSelf && (
                  <span className={cn(PILL, "text-muted-foreground")}>You</span>
                )}
              </div>
            </div>
          </div>
          <UserActionsMenu
            target={{
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
            }}
            isSelf={isSelf}
            basePath={basePath}
          />
        </header>
      </div>

      <div className="grid grid-cols-1 items-start gap-10 @5xl:grid-cols-[minmax(0,1fr)_20rem] @5xl:gap-8">
        <div className="min-w-0">
          <UserAccessForm
            user={{
              id: user.id,
              name: user.name,
              displayUsername: user.displayUsername,
              department: user.department,
              gender: user.gender,
              hostelId: user.hostelId ?? null,
              role: user.role,
              other_roles: user.other_roles ?? [],
              other_emails: user.other_emails ?? [],
            }}
            hostels={hostels}
          />
        </div>

        <aside
          aria-label="Account facts and sessions"
          className="flex min-w-0 flex-col gap-6"
        >
          <section
            aria-labelledby="account-heading"
            className={cn(FRAME, "flex flex-col gap-1")}
          >
            <h2
              id="account-heading"
              className="flex min-h-11 items-center px-4 py-1 text-body-lg font-medium text-foreground"
            >
              Account
            </h2>
            <dl className="flex flex-col gap-1">
              <Fact label="User ID">
                <span className="truncate font-mono text-caption">
                  {user.id}
                </span>
                <CopyButton value={user.id} label="user ID" />
              </Fact>
              <Fact label="Email">
                <span className="truncate" title={user.email}>
                  {user.email}
                </span>
                <CopyButton value={user.email} label="email" />
              </Fact>
              <Fact label="Hostel">{hostelName}</Fact>
              <Fact label="Joined">{formatDate(user.createdAt)}</Fact>
              <Fact label="Last updated">{formatDate(user.updatedAt)}</Fact>
            </dl>
          </section>
          <UserSessions
            userId={user.id}
            userName={user.name}
            initialSessions={sessions}
          />
        </aside>
      </div>
    </div>
  );
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        TILE,
        "flex min-h-11 items-center justify-between gap-3 px-3 py-1.5"
      )}
    >
      <dt className="shrink-0 text-body text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center justify-end gap-1 text-right text-body text-foreground">
        {children}
      </dd>
    </div>
  );
}
