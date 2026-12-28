"use client";

import { motion } from "framer-motion";
import {
  ArrowUpRight,
  LayoutDashboard,
  LogIn,
  Search,
  Settings,
  User,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import ProfileDropdown from "@/components/common/profile-dropdown";
import { Icon } from "@/components/icons";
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
import { AuthButtonLink } from "@/components/utils/link";
import {
  getNavLinks,
  type NavLink,
  SUPPORT_LINKS,
  socials,
} from "@/constants/links";
import { cn } from "@/lib/utils";
import type { Session } from "~/auth";
import { Link, usePathname, useRouter } from "~/lib/router";
import { twUtility } from "../utils/tailwind-classes";
import { NavTabs } from "./nav-tabs";
import { ThemePopover } from "./theme-switcher";

const loggedInList = [
  { path: "/dashboard", title: "Dashboard", icon: LayoutDashboard },
  { path: "/dashboard/settings", title: "Settings", icon: Settings },
];

interface NavbarProps {
  user?: Session["user"];
}

export default function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const navLinks = getNavLinks(user);

  // Memoized categories logic
  const { categories } = useMemo(() => {
    const cats = [
      "all",
      ...new Set(navLinks.map((l) => l.category).filter(Boolean)),
    ];
    return { categories: cats };
  }, [navLinks]);

  const [activeCategory, setActiveCategory] = useState<string>("all");

  const availableLinks = useMemo(
    () =>
      navLinks.filter(
        (link) => activeCategory === "all" || link.category === activeCategory
      ),
    [activeCategory, navLinks]
  );

  return (
    <header
      id="navbar"
      className={cn(
        "z-50 w-full transition-all duration-300",
        "bg-background/80 backdrop-blur-xl supports-backdrop-filter:bg-background/70"
      )}
    >
      <div className="w-full max-w-(--max-app-width) mx-auto">
        <div className="flex h-16 items-center justify-between gap-4 px-4">
          {/* Brand */}
          <Link
            href="/"
            className="flex items-center gap-2 transition-opacity hover:opacity-80"
          >
            <ApplicationInfo />
          </Link>

          {/* Actions */}
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <QuickLinks user={user} publicLinks={navLinks} />

            <div className="mx-1 hidden h-6 w-px bg-border sm:block" />

            <ThemePopover />

            {user ? (
              <ProfileDropdown user={user} />
            ) : (
              <AuthButtonLink
                size="sm"
                href={pathname}
                variant="default"
                className="px-4"
              >
                Log In
              </AuthButtonLink>
            )}
          </div>
        </div>

        <div className="px-4 pb-0">
          <div className="flex flex-col gap-2">
            {categories.length > 1 && (
              <div
                className={cn(
                  "flex items-center gap-1 overflow-x-auto no-scrollbar py-1 -mx-4 px-4 mask-fade-sides",
                  twUtility.horizontalScroll
                )}
              >
                {categories.map((category) => (
                  <button
                    type="button"
                    key={category}
                    aria-pressed={activeCategory === category}
                    onClick={() => setActiveCategory(category)}
                    className={cn(
                      "relative h-8 whitespace-nowrap rounded-md px-3 text-body capitalize transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                      activeCategory === category
                        ? "font-medium text-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {category}
                    {activeCategory === category && (
                      <motion.div
                        layoutId="navbar-category-pill"
                        className="absolute inset-0 -z-10 rounded-md bg-muted"
                        transition={{
                          type: "spring",
                          bounce: 0.2,
                          duration: 0.6,
                        }}
                      />
                    )}
                  </button>
                ))}
              </div>
            )}

            {/* Main Navigation Tabs */}
            <div className="pt-1 pb-1">
              <NavTabs
                key={activeCategory}
                navLinks={availableLinks.map((link) => ({
                  id: link.href,
                  href: link.href,
                  children: (
                    <span className="flex items-center gap-2">
                      {link.Icon && (
                        <link.Icon className="size-4" aria-hidden="true" />
                      )}
                      {link.title}
                    </span>
                  ),
                  isNew: link.isNew,
                  items: link.items,
                }))}
              />
            </div>
          </div>
        </div>
      </div>
    </header>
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
        <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded-sm bg-muted px-1.5 font-mono text-caption font-medium text-muted-foreground">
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

//  UTILITY COMPONENTS

export function SocialBar({ className }: { className?: string }) {
  if (socials.length === 0) return null;
  return (
    <div className={cn("flex items-center gap-1", className)}>
      {socials.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          target="_blank"
          className={cn(
            "flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors",
            "hover:bg-muted hover:text-foreground"
          )}
        >
          <link.icon className="size-4" />
        </Link>
      ))}
    </div>
  );
}

export function SupportBar() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {SUPPORT_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="group flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary transition-colors"
        >
          {link.title}
          <ArrowUpRight className="size-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      ))}
    </div>
  );
}
export function GoToTopButton({ className }: { className?: string }) {
  const handleClick = () => {
    window?.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn(
        "text-xs text-muted-foreground hover:text-foreground",
        className
      )}
      onClick={handleClick}
    >
      Back to Top <Icon name="arrow-up" />
    </Button>
  );
}
