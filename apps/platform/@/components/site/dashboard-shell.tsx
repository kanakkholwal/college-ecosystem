"use client";

import {
  Check,
  ChevronsUpDown,
  Globe,
  LayoutGrid,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { type ReactNode, useMemo, useTransition } from "react";
import { QuickLinks } from "@/components/common/navbar";
import ProfileDropdown from "@/components/common/profile-dropdown";
import { ThemePopover } from "@/components/common/theme-switcher";
import { ApplicationInfo } from "@/components/logo";
import {
  type Crumb,
  isWithin,
  ShellFrame,
  ShellTrail,
  shellNavItemClass,
} from "@/components/site/workspace-shell";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { getNavLinks, getSideNavLinks } from "@/constants/links";
import { useCookieWithUtils } from "@/hooks/use-cookie";
import { cn } from "@/lib/utils";
import { authClient, type Session } from "~/auth/client";
import { ALLOWED_ROLES } from "~/constants";
import { Link, usePathname, useSearchParams } from "~/lib/router";
import { changeCase } from "~/utils/string";

type User = Session["user"];
type SideNavLink = ReturnType<typeof getSideNavLinks>[number];

// Order is render order. Paths are relative to the dashboard root.
const SECTIONS: { label?: string; match: RegExp }[] = [
  { match: /^$/ },
  { label: "Administration", match: /^\/(users|result)(\/|$)/ },
  {
    label: "Academics",
    match: /^\/(courses|schedules|events|rooms|attendance-personal)(\/|$)/,
  },
  { label: "Hostel", match: /^\/(hostels|h|outpass)(\/|$)/ },
  { label: "Account", match: /^\/settings(\/|$)/ },
];

function groupLinks(links: SideNavLink[], root: string) {
  const groups = SECTIONS.map((section) => ({
    label: section.label,
    items: [] as SideNavLink[],
  }));
  const rest: SideNavLink[] = [];
  for (const link of links) {
    const relative = link.href.slice(root.length);
    const index = SECTIONS.findIndex((section) => section.match.test(relative));
    if (index === -1) rest.push(link);
    else groups[index].items.push(link);
  }
  // Keep Account last even when an unknown link lands in "More".
  const account = groups.pop();
  if (rest.length > 0) groups.push({ label: "More", items: rest });
  if (account) groups.push(account);
  return groups.filter((group) => group.items.length > 0);
}

const SEGMENT_LABELS: Record<string, string> = { h: "Hostel" };

function segmentLabel(segment: string) {
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {}
  if (SEGMENT_LABELS[decoded]) return SEGMENT_LABELS[decoded];
  // Ids and roll numbers read better verbatim than title-cased.
  return /\d/.test(decoded) ? decoded : changeCase(decoded, "title");
}

/** Role dashboards: the same shell as app pages, with the role's sections in the sidebar. */
export function DashboardShell({
  user,
  moderator,
  impersonatedBy,
  children,
}: {
  user: User;
  moderator: string;
  impersonatedBy?: string | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { value: hostelSlug } = useCookieWithUtils("hostel:slug");
  const root = `/${moderator}`;
  const navLinks = useMemo(() => getNavLinks(user), [user]);
  const sideLinks = useMemo(
    () => getSideNavLinks(moderator, undefined, hostelSlug),
    [moderator, hostelSlug]
  );

  const crumbs = useMemo(() => {
    const segments = pathname.split("/").filter(Boolean);
    const titles = new Map<string, string>();
    for (const link of sideLinks) {
      titles.set(link.href, link.title);
      for (const item of link.items ?? []) titles.set(item.href, item.title);
    }
    const trail: Crumb[] = segments.map((segment, index) => {
      const href = `/${segments.slice(0, index + 1).join("/")}`;
      return {
        href,
        label:
          index === 0
            ? changeCase(segment, "title")
            : (titles.get(href) ?? segmentLabel(segment)),
      };
    });
    if (trail.length === 1) trail.push({ href: "#", label: "Overview" });
    return trail;
  }, [pathname, sideLinks]);

  return (
    <ShellFrame
      banner={impersonatedBy ? <ImpersonationBanner user={user} /> : null}
      nav={(onNavigate) => (
        <DashboardNav
          user={user}
          moderator={moderator}
          root={root}
          links={sideLinks}
          onNavigate={onNavigate}
        />
      )}
      start={
        <>
          <Link
            href={root}
            className="rounded-lg lg:hidden"
            aria-label="Dashboard home"
          >
            <ApplicationInfo />
          </Link>
          <ShellTrail crumbs={crumbs} />
        </>
      }
      end={
        <>
          <QuickLinks user={user} publicLinks={navLinks} />
          <ThemePopover />
          <ProfileDropdown user={user} />
        </>
      }
    >
      {children}
    </ShellFrame>
  );
}

function DashboardNav({
  user,
  moderator,
  root,
  links,
  onNavigate,
}: {
  user: User;
  moderator: string;
  root: string;
  links: SideNavLink[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const groups = useMemo(() => groupLinks(links, root), [links, root]);

  const hrefFor = (href: string, preserve?: boolean) => {
    if (!preserve || pathname !== href) return href;
    const query = searchParams.toString();
    return query ? `${href}?${query}` : href;
  };
  // The root would match every page, so it is only active on an exact match.
  const activeFor = (href: string) =>
    href === root ? pathname === root : isWithin(pathname, href);

  return (
    <div className="flex h-full flex-col overflow-y-auto px-3 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] no-scrollbar">
      <Link
        href="/"
        onClick={onNavigate}
        className="mb-4 w-fit rounded-lg px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ApplicationInfo />
      </Link>

      <WorkspaceSwitcher
        user={user}
        current={moderator}
        onNavigate={onNavigate}
      />

      <nav
        aria-label={`${changeCase(moderator, "title")} dashboard`}
        className="mt-5 flex flex-col gap-5"
      >
        {groups.map((group) => (
          <div
            key={group.label ?? "overview"}
            className="flex flex-col gap-0.5"
          >
            {group.label && (
              <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const active = activeFor(item.href);
              const subItems = active ? (item.items ?? []) : [];
              return (
                <div key={item.href} className="flex flex-col gap-0.5">
                  <Link
                    href={hrefFor(item.href, item.preserveParams)}
                    onClick={onNavigate}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={shellNavItemClass(active)}
                  >
                    <item.icon
                      className={cn(
                        "size-4 shrink-0",
                        active ? "text-primary" : "text-muted-foreground"
                      )}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {item.title}
                    </span>
                  </Link>
                  {subItems.length > 0 && (
                    <ul className="flex flex-col gap-0.5 py-0.5 pl-6.5">
                      {subItems.map((sub) => {
                        const current = pathname === sub.href;
                        return (
                          <li key={sub.href}>
                            {sub.disabled ? (
                              <span
                                aria-disabled="true"
                                className="flex h-7 items-center rounded-md px-2 text-sm text-muted-foreground"
                              >
                                {sub.title}
                              </span>
                            ) : (
                              <Link
                                href={hrefFor(sub.href, item.preserveParams)}
                                onClick={onNavigate}
                                aria-current={current ? "page" : undefined}
                                className={cn(
                                  "flex h-7 items-center rounded-md px-2 text-sm outline-none transition-colors duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring",
                                  current
                                    ? "font-medium text-foreground"
                                    : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"
                                )}
                              >
                                <span className="truncate">{sub.title}</span>
                              </Link>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );
}

/** The current role, the user's other dashboards, and a way back to the site. */
function WorkspaceSwitcher({
  user,
  current,
  onNavigate,
}: {
  user: User;
  current: string;
  onNavigate?: () => void;
}) {
  const workspaces = [user.role, ...(user.other_roles ?? [])].filter(
    (role, index, all) =>
      (ALLOWED_ROLES as readonly string[]).includes(role) &&
      all.indexOf(role) === index
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="flex w-full items-center gap-2.5 rounded-xl bg-background p-2 text-left shadow-(--surface-shadow) outline-none transition-colors duration-(--duration-fast) hover:bg-background/70 focus-visible:ring-2 focus-visible:ring-ring dark:bg-popover"
          />
        }
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-card text-primary">
          <LayoutGrid className="size-4" aria-hidden="true" />
        </span>
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-sm font-medium text-foreground">
            {changeCase(current, "title")}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {user.name}
          </span>
        </span>
        <ChevronsUpDown
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent className="min-w-56" sideOffset={6}>
        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
        {workspaces.map((role) => (
          <DropdownMenuItem
            key={role}
            render={
              <Link
                href={`/${role}`}
                aria-current={role === current ? "page" : undefined}
                onClick={onNavigate}
              />
            }
          >
            <LayoutGrid className="text-muted-foreground" aria-hidden="true" />
            <span className="flex-1 truncate">{changeCase(role, "title")}</span>
            {role === current && (
              <>
                <Check className="text-primary" aria-hidden="true" />
                <span className="sr-only">(current)</span>
              </>
            )}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          render={<Link href={`/u/${user.username}`} onClick={onNavigate} />}
        >
          <UserRound className="text-muted-foreground" aria-hidden="true" />
          Public profile
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/" onClick={onNavigate} />}>
          <Globe className="text-muted-foreground" aria-hidden="true" />
          Back to site
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ImpersonationBanner({ user }: { user: User }) {
  const [pending, startTransition] = useTransition();

  const stop = () =>
    startTransition(async () => {
      const { error } = await authClient.admin.stopImpersonating();
      if (error) {
        toast.error(error.message || "Could not stop impersonating");
        return;
      }
      // A full load drops the impersonated session from every cached segment.
      window.location.assign("/dashboard");
    });

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-warning/10 px-4 py-2 md:px-6"
    >
      <ShieldAlert
        className="size-4 shrink-0 text-warning"
        aria-hidden="true"
      />
      <p className="min-w-0 flex-1 text-body text-foreground">
        <span className="font-medium">Impersonating {user.name}</span>{" "}
        <span className="text-muted-foreground">
          (@{user.username}). Every action runs as this account.
        </span>
      </p>
      <Button size="sm" variant="outline" onClick={stop} disabled={pending}>
        {pending ? "Stopping..." : "Stop impersonating"}
      </Button>
    </div>
  );
}
