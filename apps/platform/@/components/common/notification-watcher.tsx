"use client";

import { useEffect } from "react";
import { getNoticeAlertsFn } from "~/actions/notice-board";
import { getSpacesAlertsFn } from "~/actions/spaces";
import {
  ALERTS_CHANGED,
  notificationsSupported,
  readAlertPrefs,
  readSince,
  writeSince,
} from "~/lib/alerts/prefs";
import type { AlertItem } from "~/lib/alerts/types";

const EVERY_MS = 3 * 60_000;

async function show(item: AlertItem) {
  const options = {
    body: item.body,
    tag: item.id,
    icon: "/favicon/web-app-manifest-192x192.png",
    badge: "/favicon/icon.png",
    data: { url: item.url },
  };
  // Through the service worker when there is one, so a click can focus or open the app.
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration) return registration.showNotification(item.title, options);
  const n = new Notification(item.title, options);
  n.onclick = () => {
    window.focus();
    window.location.assign(item.url);
  };
}

async function poll() {
  const prefs = readAlertPrefs();
  if (
    Notification.permission !== "granted" ||
    (!prefs.notices && !prefs.spaces)
  )
    return;
  const since = readSince();
  const startedAt = new Date().toISOString();
  const [notices, replies] = await Promise.all([
    prefs.notices ? getNoticeAlertsFn({ data: since }) : [],
    prefs.spaces ? getSpacesAlertsFn({ data: since }) : [],
  ]);
  writeSince(startedAt);
  for (const item of [...notices, ...replies].slice(0, 5)) await show(item);
}

/** Polls for new notices and replies while a tab is open; one tab polls at a time. */
export function NotificationWatcher() {
  useEffect(() => {
    if (!notificationsSupported()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const tick = async () => {
      try {
        // Several open tabs share one poll; the others skip while the lock is held.
        if (navigator.locks) {
          await navigator.locks.request(
            "cp:alerts",
            { ifAvailable: true },
            (lock) => (lock ? poll() : undefined)
          );
        } else await poll();
      } catch (error) {
        console.warn("[alerts] poll failed", error);
      }
      if (!stopped) timer = setTimeout(tick, EVERY_MS);
    };

    const restart = () => {
      clearTimeout(timer);
      void tick();
    };
    timer = setTimeout(tick, 15_000);
    window.addEventListener(ALERTS_CHANGED, restart);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener(ALERTS_CHANGED, restart);
    };
  }, []);
  return null;
}
