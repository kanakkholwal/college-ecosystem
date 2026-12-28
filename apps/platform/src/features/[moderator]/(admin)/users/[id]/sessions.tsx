"use client";

import { EmptyNote } from "@/components/application/dashboard/primitives";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import {
  Laptop,
  LogOut,
  MonitorSmartphone,
  Smartphone,
  TriangleAlert,
  UserCog,
} from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "@/components/ui/toast";
import {
  type AdminSessionRow,
  revokeUserSessionById,
} from "~/actions/dashboard.admin";
import { authClient } from "~/auth/client";
import { FRAME, TILE } from "../shared";
import { PILL } from "../ui";

function deviceLabel(userAgent: string | null) {
  if (!userAgent) return "Unknown device";
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /Chrome\//.test(userAgent)
      ? "Chrome"
      : /Firefox\//.test(userAgent)
        ? "Firefox"
        : /Safari\//.test(userAgent)
          ? "Safari"
          : "Browser";
  const os = /Android/.test(userAgent)
    ? "Android"
    : /iPhone|iPad/.test(userAgent)
      ? "iOS"
      : /Windows/.test(userAgent)
        ? "Windows"
        : /Mac OS X/.test(userAgent)
          ? "macOS"
          : /Linux/.test(userAgent)
            ? "Linux"
            : null;
  return os ? `${browser} on ${os}` : browser;
}

const ago = (value: Date | string) =>
  formatDistanceToNow(new Date(value), { addSuffix: true });

function SessionsFrame({
  count,
  action,
  children,
}: {
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby="sessions-heading"
      className={cn(FRAME, "flex flex-col gap-1")}
    >
      <div className="flex min-h-11 items-center justify-between gap-3 py-1 pr-1 pl-4">
        <h2
          id="sessions-heading"
          className="flex items-center gap-2 text-body-lg font-medium text-foreground"
        >
          Sessions
          {count !== undefined && count > 0 && (
            <span
              className={cn(
                PILL,
                "bg-background tabular-nums text-muted-foreground dark:bg-popover"
              )}
            >
              {count}
            </span>
          )}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function UserSessions({
  userId,
  userName,
  initialSessions,
}: {
  userId: string;
  userName: string;
  initialSessions: AdminSessionRow[] | null;
}) {
  const [sessions, setSessions] = useState(initialSessions);
  const [confirmAll, setConfirmAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const revoke = (sessionId: string) =>
    startTransition(async () => {
      setBusyId(sessionId);
      const ok = await revokeUserSessionById(userId, sessionId);
      setBusyId(null);
      if (!ok) {
        toast.error("Couldn't sign out that session");
        return;
      }
      setSessions((prev) => prev?.filter((s) => s.id !== sessionId) ?? null);
      toast.success("Session signed out");
    });

  const revokeAll = () =>
    startTransition(async () => {
      const { error } = await authClient.admin.revokeUserSessions({ userId });
      if (error) {
        toast.error(error.message || "Couldn't sign out all sessions");
        return;
      }
      setConfirmAll(false);
      setSessions([]);
      toast.success(`${userName} is signed out everywhere`);
    });

  if (sessions === null) {
    return (
      <SessionsFrame>
        <div role="alert" className={cn(TILE, "flex items-start gap-3 p-4")}>
          <TriangleAlert
            className="mt-0.5 size-5 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <p className="text-body text-muted-foreground">
            Sessions couldn't load. Only the admin role can view them; refresh
            to try again.
          </p>
        </div>
      </SessionsFrame>
    );
  }

  const now = Date.now();

  return (
    <SessionsFrame
      count={sessions.length}
      action={
        sessions.length > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmAll(true)}
            disabled={pending}
          >
            <LogOut aria-hidden="true" />
            Sign out everywhere
          </Button>
        ) : null
      }
    >
      {sessions.length === 0 ? (
        <div className={TILE}>
          <EmptyNote
            icon={<MonitorSmartphone />}
            title="No sessions"
            description={`${userName} isn't signed in on any device.`}
            className="bg-transparent py-8"
          />
        </div>
      ) : (
        <ul className="flex flex-col gap-1">
          {sessions.map((session) => {
            const expired = new Date(session.expiresAt).getTime() < now;
            const mobile = /mobile|android|iphone/i.test(
              session.userAgent ?? ""
            );
            const Glyph = mobile ? Smartphone : Laptop;
            const device = deviceLabel(session.userAgent);
            return (
              <li
                key={session.id}
                className={cn(TILE, "flex items-start gap-3 p-3")}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-card text-muted-foreground">
                  <Glyph className="size-4" aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p
                    className="truncate text-body font-medium text-foreground"
                    title={session.userAgent ?? undefined}
                  >
                    {device}
                  </p>
                  <p className="text-caption text-muted-foreground">
                    Signed in {ago(session.createdAt)}
                  </p>
                  <p className="text-caption text-muted-foreground">
                    <span className={expired ? "text-destructive" : undefined}>
                      {expired ? "Expired" : "Expires"} {ago(session.expiresAt)}
                    </span>
                    {session.ipAddress && (
                      <>
                        {" · "}
                        <span className="font-mono">{session.ipAddress}</span>
                      </>
                    )}
                  </p>
                  {session.impersonated && (
                    <span className={cn(PILL, "mt-1 w-fit text-warning")}>
                      <UserCog aria-hidden="true" />
                      Impersonation
                    </span>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="-mt-0.5 -mr-0.5 text-muted-foreground hover:text-destructive"
                  disabled={pending}
                  loading={busyId === session.id}
                  onClick={() => revoke(session.id)}
                  aria-label={`Sign out ${device} session`}
                  title="Sign out"
                >
                  <LogOut aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <AlertDialog
        open={confirmAll}
        onOpenChange={(open) => !pending && setConfirmAll(open)}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-subheading font-medium">
              Sign {userName} out everywhere?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-body">
              All {sessions.length} sessions end. They can sign in again
              straight away; a page they already have open may keep working for
              up to a minute.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={revokeAll}
            >
              {pending ? "Signing out..." : "Sign out everywhere"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SessionsFrame>
  );
}

export function SessionsSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className={cn(FRAME, "flex flex-col gap-1")}>
      <div className="flex min-h-11 items-center justify-between gap-3 px-4 py-1">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-8 w-36 rounded-md" />
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
          key={i}
          className={cn(TILE, "flex items-start gap-3 p-3")}
        >
          <Skeleton className="size-9 rounded-lg" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-3 w-36" />
          </div>
        </div>
      ))}
    </div>
  );
}
