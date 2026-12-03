import { createFileRoute } from "@tanstack/react-router";
import { auth } from "~/auth";
import { appConfig } from "~/project.config";

function isAllowedOrigin(origin: string | null) {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    if (import.meta.env.DEV) {
      return origin.includes("localhost") || origin.includes("127.0.0.1");
    }

    return (
      url.hostname.endsWith(`.${appConfig.appDomain}`) ||
      url.hostname === appConfig.appDomain
    );
  } catch {
    return false;
  }
}

function corsHeaders(origin: string | null): Headers {
  const allowOrigin = origin && isAllowedOrigin(origin) ? origin : "";
  const headers = new Headers();
  headers.append("Vary", "Origin");
  if (allowOrigin) {
    headers.set("Access-Control-Allow-Origin", allowOrigin);
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS, DELETE");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    headers.set("Access-Control-Allow-Credentials", "true");
  }
  return headers;
}

async function handleAuth(request: Request) {
  const res = await auth.handler(request);
  const headers = corsHeaders(request.headers.get("origin"));
  headers.forEach((value, key) => res.headers.set(key, value));
  return res;
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => handleAuth(request),
      POST: ({ request }) => handleAuth(request),
      OPTIONS: ({ request }) =>
        new Response(null, {
          status: 204,
          headers: corsHeaders(request.headers.get("origin")),
        }),
    },
  },
});
