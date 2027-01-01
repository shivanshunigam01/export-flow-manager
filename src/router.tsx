import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { ApiError } from "./lib/api";
import { routeTree } from "./routeTree.gen";

function PagePending() {
  return (
    <output className="block p-10 text-center text-sm text-muted-foreground">Loading…</output>
  );
}

export const getRouter = () => {
  const queryClient = new QueryClient({
    // Asking again does not help when the server refused or has no such record, so say so at once.
    defaultOptions: { queries: { retry: (count, error) => count < 3 && !(error instanceof ApiError && error.status >= 400 && error.status < 500) } },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent", // A page starts downloading when the pointer is on its link.
    defaultPreloadStaleTime: 0,
    // Otherwise the page before stays on screen, under the new name, until the new one is downloaded.
    defaultPendingMs: 150,
    defaultPendingMinMs: 200,
    defaultPendingComponent: PagePending,
  });

  return router;
};
