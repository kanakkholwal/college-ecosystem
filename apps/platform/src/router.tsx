import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import PageError from "~/features/(common)/error";
import { setActiveRouter } from "~/lib/router-ref";
import { routeTree } from "./routeTree.gen";

// One QueryClient per request on the server, so cached data never crosses users.
export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        retry: false,
        refetchOnReconnect: true,
        staleTime: 30_000,
      },
    },
  });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
    // Each page catches its own errors and renders them inside its layout, so one failing page
    // never takes the shell (header, sidebar, nav) down with it.
    defaultErrorComponent: PageError,
    trailingSlash: "never",
    // Plain string params, as Next's searchParams gave the ported pages.
    parseSearch: (search) =>
      Object.fromEntries(new URLSearchParams(search)) as Record<string, string>,
    stringifySearch: (search) => {
      const entries = Object.entries(search).filter(
        ([, v]) => v !== undefined && v !== null && v !== ""
      );
      const query = new URLSearchParams(
        entries.map(([k, v]) => [k, String(v)])
      ).toString();
      return query ? `?${query}` : "";
    },
  });
  setupRouterSsrQueryIntegration({ router, queryClient });
  setActiveRouter(router);
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
