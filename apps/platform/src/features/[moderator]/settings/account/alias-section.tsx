"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { setSpacesAliasFn } from "~/actions/spaces";
import { hasAlias } from "~/lib/spaces/access";

/** The name Spaces shows instead of the real one; unique, and changeable once every 30 days. */
export function AliasSection({
  initial,
}: {
  initial: string | null | undefined;
}) {
  const [saved, setSaved] = useState(hasAlias(initial) ? initial : "");
  const [value, setValue] = useState(saved);
  const [busy, setBusy] = useState(false);
  const dirty = value.trim() !== saved;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await setSpacesAliasFn({ data: value });
      if (result.ok) {
        setSaved(result.data.alias);
        setValue(result.data.alias);
        toast.success(`You're @${result.data.alias} in Spaces`);
      } else toast.error(result.error);
    } catch {
      toast.error("Couldn't save your alias");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <FieldSet>
        <FieldLegend>Spaces alias</FieldLegend>
        <FieldDescription>
          Shown on your Spaces posts instead of your name. Other students never
          see who is behind it.
        </FieldDescription>
        <div className="flex flex-col gap-2">
          <label
            htmlFor="spaces-alias"
            className="text-body font-medium text-foreground"
          >
            Alias
          </label>
          <div className="flex items-center gap-2">
            <span
              className="text-body text-muted-foreground"
              aria-hidden="true"
            >
              @
            </span>
            <Input
              id="spaces-alias"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={24}
              autoComplete="off"
              spellCheck={false}
              placeholder="quiet_otter"
            />
          </div>
          <p className="text-caption text-muted-foreground">
            3 to 24 letters, numbers or underscores. Not your username or roll
            number. You can change it once every 30 days.
          </p>
        </div>
      </FieldSet>
      <div className="flex justify-end">
        <Button
          type="submit"
          loading={busy}
          disabled={!dirty || value.trim().length < 3}
        >
          {saved ? "Change alias" : "Set alias"}
        </Button>
      </div>
    </form>
  );
}
