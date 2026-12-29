// Decision (product): no web push, so alerts only fire while some tab of the app is open.
// Preferences live in localStorage per browser, which also scopes them to the device.
export type AlertKind = "notices" | "spaces";

const KEY = "cp:alerts";
const SINCE = "cp:alerts:since";
export const ALERTS_CHANGED = "cp:alerts-changed";

export type AlertPrefs = Record<AlertKind, boolean>;
const DEFAULTS: AlertPrefs = { notices: true, spaces: true };

export function readAlertPrefs(): AlertPrefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULTS;
  }
}

export function writeAlertPrefs(prefs: AlertPrefs) {
  localStorage.setItem(KEY, JSON.stringify(prefs));
  window.dispatchEvent(new Event(ALERTS_CHANGED));
}

export const notificationsSupported = () =>
  typeof window !== "undefined" && "Notification" in window;

export function readSince(): string {
  return localStorage.getItem(SINCE) ?? new Date().toISOString();
}

export function writeSince(at: string) {
  localStorage.setItem(SINCE, at);
}
