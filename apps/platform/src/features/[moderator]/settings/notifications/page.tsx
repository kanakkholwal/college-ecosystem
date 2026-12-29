"use client";

import { BellOff, BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import {
  type AlertKind,
  type AlertPrefs,
  notificationsSupported,
  readAlertPrefs,
  writeAlertPrefs,
} from "~/lib/alerts/prefs";

type Permission = NotificationPermission | "unsupported";

const KINDS: { kind: AlertKind; label: string; help: string }[] = [
  {
    kind: "notices",
    label: "New notices",
    help: "When a notice for your department, year or hostel goes up.",
  },
  {
    kind: "spaces",
    label: "Replies in Spaces",
    help: "When someone replies to your post or comment.",
  },
];

export default function NotificationsPage() {
  // Read after mount: permission and localStorage don't exist during server render.
  const [permission, setPermission] = useState<Permission | null>(null);
  const [prefs, setPrefs] = useState<AlertPrefs | null>(null);

  useEffect(() => {
    setPermission(
      notificationsSupported() ? Notification.permission : "unsupported"
    );
    setPrefs(readAlertPrefs());
  }, []);

  const ask = async () => {
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      writeAlertPrefs(readAlertPrefs());
      toast.success("Notifications are on for this browser");
    }
  };

  const toggle = (kind: AlertKind, on: boolean) => {
    if (!prefs) return;
    const next = { ...prefs, [kind]: on };
    setPrefs(next);
    writeAlertPrefs(next);
  };

  return (
    <FieldSet>
      <FieldLegend>Notifications</FieldLegend>
      <FieldDescription>
        Alerts show on this device while the app is open in a tab or installed.
        Each browser keeps its own settings.
      </FieldDescription>

      {permission === null || prefs === null ? null : permission ===
        "unsupported" ? (
        <Status
          icon={BellOff}
          title="This browser can't show notifications"
          body="Try Chrome, Edge, Firefox or Safari, or install the app from your browser menu."
        />
      ) : permission === "denied" ? (
        <Status
          icon={BellOff}
          title="Notifications are blocked"
          body="Allow them for this site in your browser's site settings, then reload this page."
        />
      ) : permission === "default" ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-muted/60 p-4">
          <span className="flex flex-col text-body text-foreground">
            Turn on notifications
            <span className="text-caption text-muted-foreground">
              Your browser will ask for permission once.
            </span>
          </span>
          <Button onClick={ask}>
            <BellRing aria-hidden="true" />
            Turn on
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {KINDS.map(({ kind, label, help }) => (
            <li
              key={kind}
              className="flex items-center justify-between gap-4 rounded-2xl bg-muted/60 p-4"
            >
              <span
                id={`alert-${kind}`}
                className="flex flex-col text-body text-foreground"
              >
                {label}
                <span className="text-caption text-muted-foreground">
                  {help}
                </span>
              </span>
              <Switch
                aria-labelledby={`alert-${kind}`}
                checked={prefs[kind]}
                onCheckedChange={(c) => toggle(kind, !!c)}
              />
            </li>
          ))}
        </ul>
      )}
    </FieldSet>
  );
}

function Status({
  icon: Icon,
  title,
  body,
}: {
  icon: typeof BellOff;
  title: string;
  body: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-muted/60 p-4">
      <Icon
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="flex flex-col text-body text-foreground">
        {title}
        <span className="text-caption text-muted-foreground">{body}</span>
      </span>
    </div>
  );
}
