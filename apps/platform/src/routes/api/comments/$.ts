import { createBetterAuthAdapter } from "@fuma-comment/server/adapters/better-auth";
import { createDrizzleAdapter } from "@fuma-comment/server/adapters/drizzle";
import { CustomComment } from "@fuma-comment/server/custom";
import { createFileRoute } from "@tanstack/react-router";
import { auth as betterAuth } from "~/auth";
import { db } from "~/db/connect";
import { comments, rates, roles, users } from "~/db/schema";

let commentApi: ReturnType<typeof CustomComment> | null = null;

// Built on first request: the auth and DB adapters must not run in global scope on Workers.
function getCommentApi() {
  commentApi ??= CustomComment({
    mention: { enabled: true },
    auth: createBetterAuthAdapter(betterAuth),
    storage: createDrizzleAdapter({
      auth: "better-auth",
      db,
      schemas: { comments, rates, roles, user: users },
    }),
  });
  return commentApi;
}

async function handle(request: Request, splat: string | undefined) {
  const url = new URL(request.url);
  const res = await getCommentApi().handleRequest(
    request.method,
    (splat ?? "").replace(/\/$/, ""),
    (params) => {
      const headers = new Map<string, string>();
      for (const [key, value] of request.headers) headers.set(key, value);
      return {
        req: request,
        method: request.method,
        headers,
        body: () => request.json(),
        params,
        queryParams: url.searchParams,
      };
    }
  );
  if (!res) return Response.json({ message: "Not Found" }, { status: 404 });
  return Response.json(res.data, {
    status: res.type === "success" ? 200 : res.status,
  });
}

export const Route = createFileRoute("/api/comments/$")({
  server: {
    handlers: {
      GET: ({ request, params }) => handle(request, params._splat),
      POST: ({ request, params }) => handle(request, params._splat),
      PATCH: ({ request, params }) => handle(request, params._splat),
      DELETE: ({ request, params }) => handle(request, params._splat),
    },
  },
});
