"use client";

import { Menu } from "lucide-react";
import { Fragment, type ReactNode, useMemo, useState } from "react";
import { QuickLinks } from "@/components/common/navbar";
import ProfileDropdown from "@/components/common/profile-dropdown";
import { ThemePopover } from "@/components/common/theme-switcher";
import { ApplicationInfo } from "@/components/logo";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { AuthButtonLink } from "@/components/utils/link";
import { getNavLinks, type NavLink } from "@/constants/links";
import { cn } from "@/lib/utils";
import type { Session } from "~/auth";
import { Link, usePathname } from "~/lib/router";

type User = Session["user"] | undefined;

const GROUPS: { id: string; label: string }[] = [
  { id: "academic", label: "Academics" },
  { id: "community", label: "Community" },
  { id: "dashboard", label: "You" },
  { id: "general", label: "Explore" },
];

export const isWithin = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** Sidebar row: muted at rest, a raised pill when active. 44px below lg, where it lives in the touch sheet. */
export const shellNavItemClass = (active: boolean) =>
  cn(
    "flex h-11 items-center gap-2.5 rounded-lg px-2 text-base outline-none lg:h-8 lg:text-sm transition-[color,background-color] duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring",
    active
      ? "bg-background font-medium text-foreground shadow-(--surface-shadow) dark:bg-popover"
      : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"
  );

/** Sticky grey sidebar beside a slim top bar; mobile opens the same nav in a sheet. */
export function ShellFrame({
  nav,
  start,
  end,
  banner,
  children,
}: {
  nav: (onNavigate?: () => void) => ReactNode;
  start?: ReactNode;
  end?: ReactNode;
  banner?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-dvh w-full bg-background lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh bg-card [view-transition-name:campus-sidebar] lg:block">
        {nav()}
      </aside>
      <div className="flex min-w-0 flex-col">
        {banner}
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 bg-background/85 px-4 backdrop-blur-md [view-transition-name:campus-topbar] md:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Open menu"
                  className="lg:hidden"
                />
              }
            >
              <Menu />
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-card p-0">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              {nav(() => setOpen(false))}
            </SheetContent>
          </Sheet>
          {start}
          <div className="ml-auto flex items-center gap-2">{end}</div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="@container flex min-w-0 flex-1 flex-col outline-none"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export type Crumb = { href: string; label: string };

/** Optional group label, then crumbs; the last one is plain text, not a link. */
export function ShellTrail({
  lead,
  crumbs,
}: {
  lead?: string;
  crumbs: Crumb[];
}) {
  if (crumbs.length === 0) return null;
  return (
    <Breadcrumb size="sm" className="hidden min-w-0 sm:block">
      <BreadcrumbList className="flex-nowrap">
        {lead && (
          <>
            <BreadcrumbItem>{lead}</BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        )}
        {crumbs.map((crumb, i) => {
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={crumb.href}>
              <BreadcrumbItem className={cn(last && "min-w-0")}>
                {last ? (
                  <BreadcrumbPage className="truncate">
                    {crumb.label}
                  </BreadcrumbPage>
                ) : (
                  <Link
                    href={crumb.href}
                    className="whitespace-nowrap rounded-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {crumb.label}
                  </Link>
                )}
              </BreadcrumbItem>
              {!last && <BreadcrumbSeparator />}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

/** App pages: grouped public modules in the sidebar, search, appearance and account up top. */
export function WorkspaceShell({
  user,
  children,
}: {
  user: User;
  children: ReactNode;
}) {
  const links = useMemo(() => getNavLinks(user), [user]);
  const pathname = usePathname();

  return (
    <ShellFrame
      nav={(onNavigate) => (
        <WorkspaceNav links={links} onNavigate={onNavigate} />
      )}
      start={
        <>
          <Link href="/" className="rounded-lg lg:hidden" aria-label="Home">
            <ApplicationInfo />
          </Link>
          <WorkspaceTrail links={links} />
        </>
      }
      end={
        <>
          <QuickLinks user={user} publicLinks={links} />
          <ThemePopover />
          {user ? (
            <ProfileDropdown user={user} />
          ) : (
            <AuthButtonLink size="sm" href={pathname} variant="default">
              Log in
            </AuthButtonLink>
          )}
        </>
      }
    >
      {children}
    </ShellFrame>
  );
}

const crumbLabel = (segment: string) => {
  const text = decodeURIComponent(segment).replace(/[-_]+/g, " ");
  // Course codes and roll numbers read as written; words get a capital.
  return /\d/.test(text)
    ? text.toUpperCase()
    : text.charAt(0).toUpperCase() + text.slice(1);
};

function WorkspaceTrail({ links }: { links: NavLink[] }) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const module = links
    .filter((link) => isWithin(pathname, link.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const group = GROUPS.find((g) => g.id === module?.category);

  const moduleDepth = module
    ? module.href.split("/").filter(Boolean).length
    : 0;
  const crumbs: Crumb[] = [];
  if (module) crumbs.push({ href: module.href, label: module.title });
  for (let i = Math.max(moduleDepth, 0); i < segments.length; i++) {
    crumbs.push({
      href: `/${segments.slice(0, i + 1).join("/")}`,
      label: crumbLabel(segments[i]),
    });
  }
  return <ShellTrail lead={group?.label} crumbs={crumbs} />;
}

function WorkspaceNav({
  links,
  onNavigate,
}: {
  links: NavLink[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const groups = GROUPS.map((group) => ({
    ...group,
    items: links.filter((link) => link.category === group.id),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="flex h-full flex-col overflow-y-auto px-3 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] no-scrollbar">
      <Link
        href="/"
        onClick={onNavigate}
        className="mb-6 w-fit rounded-lg px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ApplicationInfo />
      </Link>

      <nav aria-label="Modules" className="flex flex-col gap-5">
        {groups.map((group) => (
          <div key={group.id} className="flex flex-col gap-0.5">
            <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">
              {group.label}
            </p>
            {group.items.map((item) => {
              const active = isWithin(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={shellNavItemClass(active)}
                >
                  {item.Icon && (
                    <item.Icon
                      className={cn(
                        "size-4 shrink-0",
                        active ? "text-primary" : "text-muted-foreground"
                      )}
                      aria-hidden="true"
                    />
                  )}
                  <span className="min-w-0 flex-1 truncate">{item.title}</span>
                  {item.isNew && (
                    <span className="text-xs text-primary">New</span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );
}
