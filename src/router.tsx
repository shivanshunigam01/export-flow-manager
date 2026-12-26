import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { ApiError } from "./lib/api";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    // Asking again does not help when the server refused or has no such record, so say so at once.
    defaultOptions: { queries: { retry: (count, error) => count < 3 && !(error instanceof ApiError && error.status >= 400 && error.status < 500) } },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
