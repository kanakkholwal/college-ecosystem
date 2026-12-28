export type ParsedUserAgent = {
  browser: string | null;
  os: string | null;
  mobile: boolean;
};

// Order matters: Edge, Samsung and Chrome on iOS all also claim "Chrome" or "Safari".
const BROWSERS: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\//, "Edge"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Version\/[\d.]+.*Safari\//, "Safari"],
];

// iPadOS and iOS say "like Mac OS X", and Android says "Linux", so they go first.
const SYSTEMS: [RegExp, string][] = [
  [/Windows/, "Windows"],
  [/iPhone|iPad|iPod/, "iOS"],
  [/Android/, "Android"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Linux/, "Linux"],
];

const match = (ua: string, table: [RegExp, string][]) =>
  table.find(([pattern]) => pattern.test(ua))?.[1] ?? null;

export function parseUserAgent(ua: string | null | undefined): ParsedUserAgent {
  if (!ua) return { browser: null, os: null, mobile: false };
  const os = match(ua, SYSTEMS);
  return {
    browser: match(ua, BROWSERS),
    os,
    mobile: os === "Android" || os === "iOS" || /Mobile/.test(ua),
  };
}

export function deviceLabel({ browser, os }: ParsedUserAgent) {
  if (browser && os) return `${browser} on ${os}`;
  return browser ?? (os ? `${os} device` : "Unknown device");
}
