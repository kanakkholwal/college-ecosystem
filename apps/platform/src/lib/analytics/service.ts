import { cached } from "~/lib/cache/memo";
import { fetchGaSummary, type ServiceAccount } from "./ga";
import type { SiteAnalytics } from "./types";

const TTL = 3600;
const DAYS = 30;

function serviceAccount(): ServiceAccount | null {
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: runtime secret, not a build input
  const raw = process.env.GA_SERVICE_ACCOUNT_KEY;
  if (!raw) return null;
  try {
    const sa = JSON.parse(raw) as Partial<ServiceAccount>;
    return sa.client_email && sa.private_key
      ? { client_email: sa.client_email, private_key: sa.private_key }
      : null;
  } catch {
    console.error("[analytics] GA_SERVICE_ACCOUNT_KEY is not valid JSON");
    return null;
  }
}

/** Last 30 days of GA4 totals; null when GA is not configured or the call fails. */
export async function getSiteAnalytics(): Promise<SiteAnalytics | null> {
  const sa = serviceAccount();
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: runtime secret, not a build input
  const propertyId = process.env.GA_PROPERTY_ID?.replace(/^properties\//, "");
  if (!sa || !propertyId) return null;
  return cached(`platform-stats:ga:${propertyId}:${DAYS}d`, TTL, () =>
    fetchGaSummary(sa, propertyId, DAYS)
  );
}
