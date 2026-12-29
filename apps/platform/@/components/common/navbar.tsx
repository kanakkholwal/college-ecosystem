"use client";

import {
  ArrowUpRight,
  ChevronDown,
  LayoutDashboard,
  LogIn,
  Search,
  Settings,
  User,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { PiInfoDuotone } from "react-icons/pi";
import ProfileDropdown from "@/components/common/profile-dropdown";
import { ApplicationInfo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandHeader,
  CommandHint,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuDescription,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTitle,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { AuthButtonLink } from "@/components/utils/link";
import { getNavLinks, type NavLink } from "@/constants/links";
import { cn } from "@/lib/utils";
import type { Session } from "~/auth";
import { Link, usePathname, useRouter } from "~/lib/router";
import { ThemePopover } from "./theme-switcher";

const loggedInList = [
  { path: "/dashboard", title: "Dashboard", icon: LayoutDashboard },
  { path: "/dashboard/settings", title: "Settings", icon: Settings },
];

interface NavbarProps {
  user?: Session["user"];
}

// Decision (product): two clusters by relation. Campus tools lead (Results is most of the traffic),
// public pages stay visible on the right for their own traffic. `phone` tabs fit a 375px row;
// the rest are one tap away in the More sheet.
const ACADEMIC_TABS = [
  { href: "/results", label: "Results", phone: true },
  { href: "/syllabus", label: "Syllabus", phone: true },
  { href: "/schedules", label: "Time tables", phone: true },
  { href: "/classroom-availability", label: "Classrooms", phone: false },
  { href: "/academic-calendar", label: "Calendar", phone: false },
];

const PUBLIC_TABS = [
  { href: "/benefits", label: "Benefits", phone: true },
  { href: "/articles", label: "Articles", phone: true },
  { href: "/#stats", label: "Stats", phone: false },
  { href: "/about", label: "About", phone: false },
];

const ABOUT_LINK: NavLink = {
  href: "/about",
  title: "About",
  description: "Who builds the platform and why.",
  Icon: PiInfoDuotone,
  allowed_roles: ["*"],
  category: "general",
};

type MenuGroup = { id: string; label: string; items: NavLink[] };

const isActive = (pathname: string, href: string) =>
  !href.includes("#") && (pathname === href || pathname.startsWith(`${href}/`));

const tabClass = (current: boolean) =>
  cn(
    "relative inline-flex h-11 shrink-0 items-center rounded-md px-3 text-sm font-medium outline-none transition-colors duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
    current
      ? "text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-foreground"
      : "text-muted-foreground hover:text-foreground"
  );

function Tab({
  href,
  label,
  phone,
  current,
  isNew,
}: {
  href: string;
  label: string;
  phone: boolean;
  current: boolean;
  isNew?: boolean;
}) {
  return (
    <Link
      href={href}
      activeOptions={{ includeHash: true }}
      data-current={current || undefined}
      aria-current={current ? "page" : undefined}
      className={cn(
        tabClass(current),
        "gap-1.5",
        !phone && "hidden md:inline-flex"
      )}
    >
      {label}
      {isNew && (
        <span className="text-caption font-medium text-primary">New</span>
      )}
    </Link>
  );
}

// Row 2 hides while reading downwards and returns on any upward scroll.
function useHideOnScrollDown(after: number) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        if (Math.abs(y - last) < 8) return;
        setHidden(y > last && y > after);
        last = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [after]);
  return hidden;
}

/** Public pages header: brand and account row, then campus tools and public pages as two tab clusters. */
export default function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const links = useMemo(() => getNavLinks(user), [user]);
  const allowed = new Set(links.map((link) => link.href));
  const academic = ACADEMIC_TABS.filter((tab) => allowed.has(tab.href));
  const isNew = new Set(links.filter((l) => l.isNew).map((l) => l.href));
  const community: MenuGroup = {
    id: "community",
    label: "Community",
    items: links.filter((link) => link.category === "community"),
  };
  // The More sheet is the full index on phones, grouped the same way as the bar.
  const sheet: MenuGroup[] = [
    {
      id: "academic",
      label: "Academics",
      items: links.filter((link) => link.category === "academic"),
    },
    community,
    {
      id: "explore",
      label: "Explore",
      items: [
        ...links.filter((link) => link.category === "general"),
        ABOUT_LINK,
      ],
    },
  ].filter((group) => group.items.length > 0);
  const hidden = useHideOnScrollDown(64);

  const tabs = useRef<HTMLDivElement>(null);
  // On phones the tabs overflow; keep the current one in view.
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run on navigation
  useEffect(() => {
    tabs.current
      ?.querySelector("[data-current]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);

  return (
    <>
      <header className="sticky top-0 z-50 bg-background [view-transition-name:site-header]">
        <div className="mx-auto flex h-14 w-full max-w-(--max-app-width) items-center gap-2 px-4 md:h-16">
          <Link
            href="/"
            aria-label="Home"
            className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ApplicationInfo />
          </Link>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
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
        </div>
      </header>

      <nav
        aria-label="Main"
        data-hidden={hidden}
        className={cn(
          "sticky top-14 z-40 bg-background/85 backdrop-blur-md [view-transition-name:site-tabs] md:top-16",
          "transition-transform duration-(--duration-slow) ease-(--ease-ui-out) motion-reduce:transition-none",
          "data-[hidden=true]:not-focus-within:pointer-events-none data-[hidden=true]:not-focus-within:-translate-y-full"
        )}
      >
        <div className="mx-auto flex h-11 w-full max-w-(--max-app-width) items-center gap-2 px-4">
          <div
            ref={tabs}
            className="no-scrollbar -ml-3 flex h-full min-w-0 flex-1 items-center overflow-x-auto mask-[linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)] md:-mr-3 md:mask-none"
          >
            {academic.map((tab) => (
              <Tab
                key={tab.href}
                {...tab}
                current={isActive(pathname, tab.href)}
              />
            ))}
            {community.items.length > 0 && (
              <NavigationMenu className="hidden md:flex">
                <NavigationMenuList className="gap-0 [&>[data-slot=navigation-menu-pill]]:hidden">
                  <NavigationMenuItem value="community">
                    <NavigationMenuTrigger
                      className={cn(
                        tabClass(
                          community.items.some((item) =>
                            isActive(pathname, item.href)
                          )
                        ),
                        "data-[popup-open]:text-foreground"
                      )}
                    >
                      Community
                    </NavigationMenuTrigger>
                    <NavigationMenuContent>
                      <div className="flex w-80 flex-col gap-1">
                        {community.items.map((item) => (
                          <NavigationMenuLink
                            key={item.href}
                            active={isActive(pathname, item.href)}
                            render={<Link href={item.href} />}
                          >
                            <NavigationMenuTitle>
                              {item.Icon && <item.Icon aria-hidden />}
                              {item.title}
                            </NavigationMenuTitle>
                            {item.description && (
                              <NavigationMenuDescription>
                                {item.description}
                              </NavigationMenuDescription>
                            )}
                          </NavigationMenuLink>
                        ))}
                      </div>
                    </NavigationMenuContent>
                  </NavigationMenuItem>
                </NavigationMenuList>
              </NavigationMenu>
            )}
            <span
              aria-hidden
              className="mx-1 h-4 w-px shrink-0 bg-border md:hidden"
            />
            <div className="flex items-center md:ml-auto">
              {PUBLIC_TABS.map((tab) => (
                <Tab
                  key={tab.href}
                  {...tab}
                  current={isActive(pathname, tab.href)}
                  isNew={isNew.has(tab.href)}
                />
              ))}
            </div>
          </div>

          <MoreSheet groups={sheet} />
        </div>
      </nav>
    </>
  );
}

// Phones get one bottom sheet with full-width rows instead of two hover panels.
function MoreSheet({ groups }: { groups: MenuGroup[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const close = () => setOpen(false);
  const current = groups.some((group) =>
    group.items.some((item) => isActive(pathname, item.href))
  );

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <button
          type="button"
          className={cn(tabClass(current), "-mr-3 gap-1 md:hidden")}
        >
          More
          <ChevronDown aria-hidden className="size-3.5 opacity-60" />
        </button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerTitle className="sr-only">More pages</DrawerTitle>
        <div className="flex flex-col gap-4 overflow-y-auto px-2 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {groups.map((group) => (
            <section key={group.id} aria-label={group.label}>
              <p className="px-3 pb-1 text-caption font-medium text-muted-foreground">
                {group.label}
              </p>
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={close}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 outline-none transition-colors duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring active:bg-muted",
                      active && "bg-muted"
                    )}
                  >
                    {item.Icon && (
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <item.Icon className="size-5" aria-hidden />
                      </span>
                    )}
                    <span className="flex min-w-0 flex-col">
                      <span className="text-body font-medium text-foreground">
                        {item.title}
                      </span>
                      {item.description && (
                        <span className="truncate text-caption text-muted-foreground">
                          {item.description}
                        </span>
                      )}
                    </span>
                  </Link>
                );
              })}
            </section>
          ))}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

interface QuickLinksProps extends NavbarProps {
  publicLinks: NavLink[];
}

export function QuickLinks({ user, publicLinks }: QuickLinksProps) {
  const { push } = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filteredPublicLinks = useMemo(() => {
    if (!search) return publicLinks;
    const query = search.toLowerCase();
    return publicLinks.filter(
      (link) =>
        link.title.toLowerCase().includes(query) ||
        link.description?.toLowerCase().includes(query) ||
        link.category?.toLowerCase().includes(query)
    );
  }, [search, publicLinks]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setSearch("");
  };

  const go = (href: string) => {
    handleOpenChange(false);
    push(href);
  };

  // Ctrl/Cmd + K and / open the palette unless the user is typing somewhere.
  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!((e.key === "k" && (e.metaKey || e.ctrlKey)) || e.key === "/"))
        return;
      const t = e.target;
      if (
        (t instanceof HTMLElement && t.isContentEditable) ||
        t instanceof HTMLInputElement ||
        t instanceof HTMLTextAreaElement ||
        t instanceof HTMLSelectElement
      ) {
        return;
      }
      e.preventDefault();
      setOpen((value) => !value);
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const accountItems = user
    ? [
        {
          title: "View profile",
          href: `/u/${user.username}`,
          Icon: User,
          keywords: "profile user",
        },
        ...loggedInList.map((item) => ({
          title: item.title,
          href: item.path,
          Icon: item.icon,
          keywords: "account settings",
        })),
      ]
    : [
        {
          title: "Sign in",
          href: "/auth/sign-in",
          Icon: LogIn,
          keywords: "auth login",
        },
      ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group hidden h-9 w-60 items-center rounded-lg bg-card px-3 text-body text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground md:flex"
      >
        <Search className="mr-2 size-4" aria-hidden="true" />
        <span className="flex-1 text-left">Search...</span>
        <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded-sm bg-muted px-1.5 text-caption font-medium text-muted-foreground">
          <span>⌘</span>K
        </kbd>
      </button>

      <Button
        onClick={() => setOpen(true)}
        size="icon-sm"
        variant="ghost"
        aria-label="Search"
        className="text-muted-foreground md:hidden"
      >
        <Search className="size-5" />
      </Button>

      <CommandDialog
        open={open}
        onOpenChange={handleOpenChange}
        label="Search the platform"
        description="Search pages, open your account and settings"
        variant="framed"
      >
        <CommandHeader>Search the platform</CommandHeader>
        <Command>
          <CommandInput
            placeholder="Search pages and settings"
            value={search}
            onValueChange={setSearch}
          />
          <CommandList className="no-scrollbar">
            <CommandEmpty>
              {search ? `No results for "${search}"` : "Start typing to search"}
            </CommandEmpty>

            {filteredPublicLinks.length > 0 && (
              <CommandGroup heading="Pages">
                {filteredPublicLinks.map((item) => (
                  <CommandItem
                    key={item.href}
                    value={`${item.title} ${item.category || ""}`}
                    keywords={item.category ?? ""}
                    onSelect={() => go(item.href)}
                  >
                    {item.Icon ? (
                      <item.Icon aria-hidden="true" />
                    ) : (
                      <ArrowUpRight aria-hidden="true" />
                    )}
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-foreground">
                        {item.title}
                      </span>
                      {item.description && (
                        <span className="truncate text-caption text-muted-foreground">
                          {item.description}
                        </span>
                      )}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            <CommandSeparator />

            <CommandGroup heading={user ? "Account" : "Authentication"}>
              {accountItems.map((item) => (
                <CommandItem
                  key={item.href}
                  value={item.title}
                  keywords={item.keywords}
                  onSelect={() => go(item.href)}
                >
                  <item.Icon aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{item.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>

          <CommandFooter className="flex items-center gap-4 text-caption text-muted-foreground">
            <CommandHint keys={["↵"]}>Open</CommandHint>
            <CommandHint keys={["↑", "↓"]}>Move</CommandHint>
            <CommandHint keys={["esc"]}>Close</CommandHint>
          </CommandFooter>
        </Command>
      </CommandDialog>
    </>
  );
}
