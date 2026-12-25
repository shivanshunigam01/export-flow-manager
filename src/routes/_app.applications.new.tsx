import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ApplicationForm } from "@/features/applications/application-form";
import { savePayload, type ApplicationForm as AppFormType } from "@/features/applications/schema";
import { api } from "@/lib/api";
import { useAuth } from "@/features/auth/auth-context";
import { toast } from "sonner";
import { useState } from "react";
import { useFormatView } from "@/features/layout/format-view";
import { useQuery } from "@tanstack/react-query";
import { fromProforma } from "@/features/proforma/copy";

export const Route = createFileRoute("/_app/applications/new")({
  validateSearch: (s: Record<string, unknown>): { pi?: string } => (typeof s.pi === "string" ? { pi: s.pi } : {}),
  component: NewApp,
});

function NewApp() {
  const navigate = useNavigate();
  const formatOnly = useFormatView();
  const { can } = useAuth();
  const { pi } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const source = useQuery({ queryKey: ["proforma", pi], queryFn: () => api<any>(`/api/proformas/${pi}`), enabled: Boolean(pi) });

  async function submit(data: AppFormType) {
    if (!can("applications.create")) { toast.error("You cannot create applications"); return false; }
    setBusy(true);
    try {
      const inserted = await api<{ id: string; app_no: string }>("/api/applications", {
        method: "POST",
        json: savePayload(data),
      });
      toast.success(`Application ${inserted.app_no} created`);
      void navigate({ to: "/applications/$id", params: { id: inserted.id }, search: formatOnly ? { view: "format" } : {} });
      return inserted.id as string;
    } catch (e: any) {
      toast.error(e.message ?? "Failed to save");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className={formatOnly ? "hidden" : undefined}>
        <h1 className="text-xl font-serif font-bold">New Export Application</h1>
        <p className="text-xs text-muted-foreground">Fill in the sheets below just like your Excel file, save, then submit for admin approval. Invoice numbers are given automatically.</p>
      </div>
      {pi && source.isLoading && <div className="p-8 text-center text-sm text-muted-foreground">Opening the proforma…</div>}
      {pi && source.error && <div className="p-8 text-center text-sm text-destructive">The proforma could not be opened. {(source.error as Error).message}</div>}
      {(!pi || source.data) && <ApplicationForm key={pi} initialValues={source.data && fromProforma(source.data)} onSubmit={submit} submitting={busy} />}
    </div>
  );
}
