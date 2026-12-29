"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import {
  getSpacesProfileVisibilityFn,
  setSpacesProfileVisibilityFn,
} from "~/actions/spaces";
import { useServerData } from "~/lib/query";

const KEY = ["settings/spaces-on-profile"];

/** Opt-in for listing alias posts on the public profile; anonymous posts never show. */
export function ProfileVisibility() {
  const initial = useServerData(KEY, () => getSpacesProfileVisibilityFn());
  const queryClient = useQueryClient();
  const [show, setShow] = useState(initial);
  const [busy, setBusy] = useState(false);

  const change = async (next: boolean) => {
    setShow(next);
    setBusy(true);
    const result = await setSpacesProfileVisibilityFn({ data: next });
    setBusy(false);
    if (!result.ok) {
      setShow(!next);
      return toast.error(result.error);
    }
    queryClient.setQueryData(KEY, next);
    toast.success(
      next
        ? "Your alias posts now show on your profile"
        : "Your alias posts are off your profile"
    );
  };

  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-muted/60 p-4">
      <span
        id="spaces-on-profile-label"
        className="flex flex-col text-body text-foreground"
      >
        Show my alias posts on my profile
        <span
          id="spaces-on-profile-help"
          className="text-caption text-muted-foreground"
        >
          Signed-in students will see your alias next to your name. Anonymous
          posts are never listed.
        </span>
      </span>
      <Switch
        aria-labelledby="spaces-on-profile-label"
        aria-describedby="spaces-on-profile-help"
        checked={show}
        disabled={busy}
        onCheckedChange={(c) => change(!!c)}
      />
    </div>
  );
}
