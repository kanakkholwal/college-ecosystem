"use client";

import { Search, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { useDebouncedCallback } from "use-debounce";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { usePathname, useRouter, useSearchParams } from "~/lib/router";

/** Writes one search param and drops `page`, so a new filter starts at page one. */
function useParamWriter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const write = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete("page");
    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  };
  return { write, pending, searchParams };
}

export function ToolbarSearch({
  id,
  label,
  placeholder,
  param = "query",
  className,
}: {
  id: string;
  label: string;
  placeholder: string;
  param?: string;
  className?: string;
}) {
  const { write, searchParams } = useParamWriter();
  const urlValue = searchParams.get(param) ?? "";
  const [value, setValue] = useState(urlValue);
  const inputRef = useRef<HTMLInputElement>(null);
  const push = useDebouncedCallback((next: string) => {
    write(param, next.trim() || null);
  }, 300);

  // Follow outside changes such as "Clear filters" without fighting the user's typing.
  useEffect(() => {
    if (document.activeElement !== inputRef.current) setValue(urlValue);
  }, [urlValue]);

  return (
    <InputGroup
      size="sm"
      className={cn("min-w-48 flex-1 @3xl:max-w-xs", className)}
    >
      <InputGroupAddon>
        <Search aria-hidden="true" />
      </InputGroupAddon>
      <InputGroupInput
        ref={inputRef}
        id={id}
        type="search"
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        className="[&::-webkit-search-cancel-button]:hidden"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          push(e.target.value);
        }}
      />
      {value && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label="Clear search"
            onClick={() => {
              setValue("");
              push.cancel();
              write(param, null);
              inputRef.current?.focus();
            }}
          >
            <X aria-hidden="true" />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

/** Segmented filter bound to one search param; the first option clears it. */
export function ToolbarSegments({
  param,
  label,
  options,
  allLabel = "All",
}: {
  param: string;
  label: string;
  options: { value: string; label: string }[];
  allLabel?: string;
}) {
  const { write, pending, searchParams } = useParamWriter();
  const current = searchParams.get(param);
  const value = options.some((o) => o.value === current)
    ? (current as string)
    : "all";

  return (
    <div className="max-w-full overflow-x-auto">
      <ToggleGroup
        variant="segmented"
        size="sm"
        label={label}
        value={value}
        aria-busy={pending}
        onValueChange={(next) => {
          if (typeof next !== "string" || !next || next === value) return;
          write(param, next === "all" ? null : next);
        }}
      >
        <ToggleGroupItem value="all">{allLabel}</ToggleGroupItem>
        {options.map((option) => (
          <ToggleGroupItem key={option.value} value={option.value}>
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
