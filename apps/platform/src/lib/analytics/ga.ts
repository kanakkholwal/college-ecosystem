import type { AnalyticsTotals, SiteAnalytics } from "./types";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const GA_BASE = "https://analyticsdata.googleapis.com/v1beta";

export type ServiceAccount = { client_email: string; private_key: string };

function base64Url(bytes: Uint8Array) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const encodeJson = (value: unknown) =>
  base64Url(new TextEncoder().encode(JSON.stringify(value)));

async function importPrivateKey(pem: string) {
  // A key pasted through a .env line can keep its "\n" escapes literally.
  const body = pem
    .replace(/\\n/g, "")
    .replace(/-----[^-]+-----/g, "")
    .replace(/\s+/g, "");
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey(
    "pkcs8",
    der.buffer as ArrayBuffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

// WebCrypto, not google-auth-library, so the same code runs on Node and Workers.
async function getAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const signingInput = `${encodeJson({ alg: "RS256", typ: "JWT" })}.${encodeJson(
    {
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/analytics.readonly",
      aud: TOKEN_URL,
      iat: now,
      exp: now + 3600,
    }
  )}`;
  const key = await importPrivateKey(sa.private_key);
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      key,
      new TextEncoder().encode(signingInput)
    )
  );
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${signingInput}.${base64Url(signature)}`,
    }),
  });
  if (!res.ok) throw new Error(`GA token ${res.status}: ${await res.text()}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

type GaRow = {
  dimensionValues?: { value: string }[];
  metricValues?: { value: string }[];
};
type GaReport = { rows?: GaRow[] };

const METRICS = [
  { name: "activeUsers" },
  { name: "screenPageViews" },
  { name: "sessions" },
];

function toTotals(row: GaRow | undefined): AnalyticsTotals {
  const m = row?.metricValues ?? [];
  return {
    users: Number(m[0]?.value ?? 0),
    pageViews: Number(m[1]?.value ?? 0),
    sessions: Number(m[2]?.value ?? 0),
  };
}

const isoDate = (d: string) =>
  `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;

/** Totals for the last `days` whole days and the span before, plus a daily series, in one batch call. */
export async function fetchGaSummary(
  sa: ServiceAccount,
  propertyId: string,
  days = 30
): Promise<SiteAnalytics> {
  const token = await getAccessToken(sa);
  const current = { startDate: `${days}daysAgo`, endDate: "yesterday" };
  const res = await fetch(
    `${GA_BASE}/properties/${propertyId}:batchRunReports`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        requests: [
          {
            // Two named ranges: GA adds a dateRange dimension and returns a row per range.
            dateRanges: [
              { ...current, name: "current" },
              {
                startDate: `${days * 2}daysAgo`,
                endDate: `${days + 1}daysAgo`,
                name: "previous",
              },
            ],
            metrics: METRICS,
          },
          {
            dateRanges: [current],
            dimensions: [{ name: "date" }],
            metrics: METRICS,
            orderBys: [{ dimension: { dimensionName: "date" } }],
            keepEmptyRows: true,
          },
        ],
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`GA batchRunReports ${res.status}: ${await res.text()}`);
  }
  const [totals, daily] =
    ((await res.json()) as { reports?: GaReport[] }).reports ?? [];
  const byRange = (name: string) =>
    totals?.rows?.find((row) => row.dimensionValues?.[0]?.value === name);

  return {
    days,
    totals: toTotals(byRange("current")),
    previousTotals: toTotals(byRange("previous")),
    series: (daily?.rows ?? []).map((row) => ({
      date: isoDate(row.dimensionValues?.[0]?.value ?? ""),
      ...toTotals(row),
    })),
    generatedAt: new Date().toISOString(),
  };
}
