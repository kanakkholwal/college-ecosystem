"use client";

import { Ellipsis, Eraser, ExternalLink } from "lucide-react";
import { useTransition } from "react";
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
import { flushCache } from "~/actions/dashboard.admin";

/** Rare maintenance actions, kept out of the header's main row. */
export function AdminActionsMenu() {
  const [pending, startTransition] = useTransition();

  const flush = () =>
    startTransition(async () => {
      const id = toast.loading("Flushing cache...");
      try {
        // flushCache resolves false on failure instead of throwing.
        if (await flushCache()) toast.success("Cache flushed", { id });
        else toast.error("Could not flush the cache", { id });
      } catch {
        toast.error("Could not flush the cache", { id });
      }
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="More admin actions"
            loading={pending}
          />
        }
      >
        <Ellipsis />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuLabel>Maintenance</DropdownMenuLabel>
        <DropdownMenuItem onClick={flush} disabled={pending}>
          <Eraser aria-hidden="true" />
          Flush cache
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          render={
            <a
              href="https://github.com/kanakkholwal/college-ecosystem"
              target="_blank"
              rel="noopener noreferrer"
            />
          }
        >
          <ExternalLink aria-hidden="true" />
          Source on GitHub
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
