"use client";

import ProfileDropdown from "@/components/common/profile-dropdown";
import { QuickLinks } from "@/components/common/navbar";
import { ThemePopover } from "@/components/common/theme-switcher";
import { ApplicationInfo } from "@/components/logo";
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
import { Menu } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import type { Session } from "~/auth";
import { Link, usePathname } from "~/lib/router";

type User = Session["user"] | undefined;

const GROUPS: { id: string; label: string }[] = [
  { id: "academic", label: "Academics" },
  { id: "community", label: "Community" },
  { id: "general", label: "More" },
  { id: "dashboard", label: "You" },
];

const isActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** App pages: a sticky sidebar of grouped modules beside a slim top bar. Mobile opens the sidebar in a sheet. */
export function WorkspaceShell({
  user,
  children,
}: {
  user: User;
  children: ReactNode;
}) {
  const links = useMemo(() => getNavLinks(user), [user]);

  return (
    <div className="min-h-dvh w-full bg-background lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh bg-card lg:block">
        <WorkspaceNav links={links} />
      </aside>
      <div className="flex min-w-0 flex-col">
        <TopBar user={user} links={links} />
        <main id="main" className="@container flex min-w-0 flex-1 flex-col">
          {children}
        </main>
      </div>
    </div>
  );
}

function TopBar({ user, links }: { user: User; links: NavLink[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-2 bg-background/85 px-4 backdrop-blur-md md:px-6">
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
          <WorkspaceNav links={links} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <Link href="/" className="rounded-lg lg:hidden" aria-label="Home">
        <ApplicationInfo />
      </Link>

      <div className="ml-auto flex items-center gap-2">
        <QuickLinks user={user} publicLinks={links} />
        <ThemePopover />
        {user ? (
          <ProfileDropdown user={user} />
        ) : (
          <AuthButtonLink size="sm" href={pathname} variant="default">
            Log in
          </AuthButtonLink>
        )}
      </div>
    </header>
  );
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
    <div className="flex h-full flex-col overflow-y-auto px-3 pt-4 pb-4 no-scrollbar">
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
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-8 items-center gap-2.5 rounded-lg px-2 text-sm outline-none transition-[color,background-color] duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-background font-medium text-foreground shadow-(--surface-shadow) dark:bg-popover"
                      : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"
                  )}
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
