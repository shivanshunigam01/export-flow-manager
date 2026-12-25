import { useRouterState } from "@tanstack/react-router";

/** True on a page opened with only the sheet on it, without the side panel and the header. */
export const useFormatView = () => useRouterState({ select: (s) => (s.location.search as { view?: string }).view === "format" });
