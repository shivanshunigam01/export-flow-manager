import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { Sidebar } from "@/features/layout/sidebar";
import { TopBar } from "@/features/layout/topbar";
import { useFormatView } from "@/features/layout/format-view";
import { permissionsFor } from "@/features/layout/nav";
import { useAuth } from "@/features/auth/auth-context";
import { useEffect } from "react";
import mark from "@/assets/shreehari-mark.png";

export const Route = createFileRoute("/_app")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { view?: "format" } => (s.view === "format" ? { view: "format" } : {}),
  component: AppLayout,
});

function AppLayout() {
  const { user, loading, can } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const formatOnly = useFormatView();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#111111] text-white">
        <div className="flex flex-col items-center gap-4">
          <img src={mark} alt="Shreehari" className="h-16 w-16 rounded-2xl object-cover ring-1 ring-white/10" />
          <div className="h-1 w-28 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-1/2 animate-pulse bg-[#FF7E00]" />
          </div>
          <p className="text-xs text-white/55 tracking-wide">Loading staff portal…</p>
        </div>
      </div>
    );
  }
  if (!user) return null;
  const needed = permissionsFor(pathname);
  const page = !needed.length || can(needed) ? <Outlet /> : <NoAccess />;
  if (formatOnly) {
    return (
      <main className="min-h-screen bg-[#f6f4f1] px-4 pb-6 md:px-6 print:bg-white print:p-0">
        {page}
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f4f1]">
      <TopBar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 min-w-0 p-4 md:p-6">
          {page}
        </main>
      </div>
    </div>
  );
}

function NoAccess() {
  return (
    <div className="p-10 text-center">
      <h1 className="text-lg font-semibold">This page is not open to you</h1>
      <p className="mt-1 text-sm text-muted-foreground">Ask the admin to give you this module.</p>
      <Link to="/" className="mt-3 inline-block text-sm font-medium text-primary underline">Go to my dashboard</Link>
    </div>
  );
}
