import type { QueryClient } from "@tanstack/react-query";
import type { AnyRouter } from "@tanstack/react-router";

let activeRouter: AnyRouter | null = null;

/** Lets server-function wrappers refresh the current view after a mutation. */
export function setActiveRouter(router: AnyRouter) {
  if (typeof window === "undefined") return;
  activeRouter = router;
}

/** Replaces Next's revalidatePath: drops cached queries and reruns loaders. */
export async function invalidateRouter(): Promise<void> {
  if (typeof window === "undefined" || !activeRouter) return;
  const queryClient = (
    activeRouter.options.context as { queryClient?: QueryClient } | undefined
  )?.queryClient;
  await Promise.all([
    queryClient?.invalidateQueries(),
    activeRouter.invalidate(),
  ]);
}
