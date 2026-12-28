"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Copy, Ellipsis, Mail, Search, UserRound, X } from "lucide-react";
import { Link } from "~/lib/router";
import { usePathname, useRouter } from "~/lib/router";
import { useEffect, useRef, useTransition } from "react";
import { useDebouncedCallback } from "use-debounce";
import { toast } from "@/components/ui/toast";
import { toSearch, type UsersQuery } from "./shared";

const FIELD_ITEMS = [
  { value: "email", label: "Email" },
  { value: "name", label: "Name" },
];

const ROLE_FILTERS = [
  { value: "all", label: "All" },
  { value: "admin", label: "Admins" },
  { value: "user", label: "Users" },
];

const SORT_ITEMS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "name:asc", label: "Name, A to Z" },
  { value: "name:desc", label: "Name, Z to A" },
  { value: "department:asc", label: "Department, A to Z" },
  { value: "department:desc", label: "Department, Z to A" },
];

function useUsersNav(query: UsersQuery) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const go = (patch: Partial<UsersQuery>) =>
    startTransition(() =>
      router.replace(`${pathname}${toSearch(query, { page: 1, ...patch })}`, {
        scroll: false,
      })
    );
  return { go, pending };
}

/** Search, role filter and sort, all bound to the URL so a filtered list can be shared. */
export function UsersToolbar({ query }: { query: UsersQuery }) {
  const { go, pending } = useUsersNav(query);
  const inputRef = useRef<HTMLInputElement>(null);
  const search = useDebouncedCallback(
    (term: string) => go({ query: term.trim() }),
    300
  );

  // Syncs "Clear search" links; keying the input would drop focus on every debounced search.
  useEffect(() => {
    const input = inputRef.current;
    if (
      input &&
      document.activeElement !== input &&
      input.value !== query.query
    ) {
      input.value = query.query;
    }
  }, [query.query]);

  const byName = query.field === "name";

  return (
    <search
      aria-label="Find users"
      aria-busy={pending}
      className="flex flex-col gap-2 @3xl:flex-row @3xl:items-center"
    >
      <div className="flex min-w-0 flex-1 gap-2">
        <InputGroup className="min-w-0 flex-1">
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            ref={inputRef}
            enterKeyHint="search"
            aria-label={byName ? "Search by name" : "Search by email"}
            placeholder={byName ? "Aarav Sharma" : "23bec001@nith.ac.in"}
            defaultValue={query.query}
            onChange={(event) => search(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") search.flush();
            }}
          />
          {query.query && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label="Clear search"
                onClick={() => {
                  search.cancel();
                  if (inputRef.current) inputRef.current.value = "";
                  go({ query: "" });
                }}
              >
                <X aria-hidden="true" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        <Select
          value={query.field}
          items={FIELD_ITEMS}
          onValueChange={(next) =>
            go({ field: next === "name" ? "name" : "email" })
          }
        >
          <SelectTrigger aria-label="Search in" className="w-28 shrink-0">
            <SelectValue placeholder="Email" className="truncate text-left" />
          </SelectTrigger>
          <SelectContent>
            {FIELD_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          variant="segmented"
          label="Primary role"
          value={query.role ?? "all"}
          onValueChange={(next) => {
            if (typeof next !== "string" || !next) return;
            go({ role: next === "admin" || next === "user" ? next : null });
          }}
        >
          {ROLE_FILTERS.map((option) => (
            <ToggleGroupItem key={option.value} value={option.value}>
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Select
          value={`${query.sort}:${query.dir}`}
          items={SORT_ITEMS}
          onValueChange={(next) => {
            const [sort, dir] = next.split(":") as [
              UsersQuery["sort"],
              UsersQuery["dir"],
            ];
            go({ sort, dir });
          }}
        >
          <SelectTrigger aria-label="Sort by" className="w-48">
            <SelectValue
              placeholder="Newest first"
              className="truncate text-left"
            />
          </SelectTrigger>
          <SelectContent>
            {SORT_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </search>
  );
}

export function PageSizeSelect({
  query,
  sizes,
}: {
  query: UsersQuery;
  sizes: readonly number[];
}) {
  const { go, pending } = useUsersNav(query);
  const items = sizes.map((size) => ({
    value: String(size),
    label: String(size),
  }));

  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor="users-page-size"
        className="text-body text-muted-foreground"
      >
        Rows per page
      </label>
      <Select
        value={String(query.size)}
        items={items}
        disabled={pending}
        onValueChange={(next) => go({ size: Number(next) })}
      >
        <SelectTrigger id="users-page-size" className="w-20">
          <SelectValue placeholder="10" />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error(`Couldn't copy the ${what.toLowerCase()}`);
  }
}

export function UserRowActions({
  id,
  name,
  email,
  href,
}: {
  id: string;
  name: string;
  email: string;
  href: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Actions for ${name}`}
            className="text-muted-foreground hover:text-foreground"
          />
        }
      >
        <Ellipsis aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem render={<Link href={href} />}>
          <UserRound aria-hidden="true" />
          View details
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => copy(email, "Email")}>
          <Mail aria-hidden="true" />
          Copy email
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => copy(id, "User ID")}>
          <Copy aria-hidden="true" />
          Copy user ID
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
