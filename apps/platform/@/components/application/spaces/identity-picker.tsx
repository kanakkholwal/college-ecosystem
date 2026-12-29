"use client";

import { VenetianMask } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Link } from "~/lib/router";

export type Identity = "alias" | "anonymous";

/** Alias or per-thread anonymous; anonymous only where the space allows it. */
export function IdentityPicker({
  value,
  onChange,
  alias,
  allowAnonymous,
  settingsHref,
}: {
  value: Identity;
  onChange: (value: Identity) => void;
  alias: string | null;
  allowAnonymous: boolean;
  settingsHref: string;
}) {
  if (!allowAnonymous) {
    return (
      <p className="text-caption text-muted-foreground">
        {alias ? (
          <>
            Posting as{" "}
            <span className="font-medium text-foreground">@{alias}</span>, never
            your name.
          </>
        ) : (
          <>
            Set an alias in{" "}
            <Link
              href={settingsHref}
              className="text-primary underline-offset-4 hover:underline"
            >
              Settings
            </Link>{" "}
            to post here.
          </>
        )}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <ToggleGroup
        type="single"
        variant="segmented"
        label="Post as"
        value={value}
        onValueChange={(v) => v && onChange(v as Identity)}
        className="w-full *:flex-1 @md:w-auto"
      >
        <ToggleGroupItem value="alias" disabled={!alias}>
          {alias ? `@${alias}` : "Your alias"}
        </ToggleGroupItem>
        {allowAnonymous && (
          <ToggleGroupItem value="anonymous">
            <VenetianMask aria-hidden="true" />
            Anonymous
          </ToggleGroupItem>
        )}
      </ToggleGroup>
      <p className="text-caption text-muted-foreground">
        {!alias ? (
          <>
            Set an alias in{" "}
            <Link
              href={settingsHref}
              className="text-primary underline-offset-4 hover:underline"
            >
              Settings
            </Link>{" "}
            to post with it.{" "}
          </>
        ) : null}
        {value === "anonymous"
          ? "Students see a random name for this thread only. Admins can still see who wrote it."
          : "Shown as your alias, never your name."}
      </p>
    </div>
  );
}
