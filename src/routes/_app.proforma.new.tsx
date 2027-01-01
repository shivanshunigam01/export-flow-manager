import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { ApplicationForm } from "@/features/applications/application-form";
import { savePayload, type ApplicationForm as FormValues } from "@/features/applications/schema";
import { useFormatView } from "@/features/layout/format-view";
import { copyOfProforma } from "@/features/proforma/copy";

type Search = { currency?: "USD" | "INR"; copy?: string };
export const Route = createFileRoute("/_app/proforma/new")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(s.currency === "INR" ? { currency: "INR" as const } : {}),
    ...(typeof s.copy === "string" ? { copy: s.copy } : {}),
  }),
  component: NewProforma,
});

function NewProforma() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const formatOnly = useFormatView();
  const { currency = "USD", copy } = Route.useSearch();
  const source = useQuery({ queryKey: ["proforma", copy], queryFn: () => api<any>(`/api/proformas/${copy}`), enabled: Boolean(copy) });

  async function submit(data: FormValues) {
    try {
      const saved = await api<any>("/api/proformas", { method: "POST", json: savePayload(data) });
      void qc.invalidateQueries({ queryKey: ["proformas"] });
      void qc.invalidateQueries({ queryKey: ["master", "products"] }); // New products were added to it.
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(`Proforma ${saved.proforma_no} saved`);
      void navigate({ to: "/proforma/$id", params: { id: saved.id }, search: formatOnly ? { view: "format" } : {} });
      return saved.id as string;
    } catch (e: any) {
      toast.error(e.message ?? "The proforma could not be saved");
      return false;
    }
  }
  return (
    <div className="space-y-4">
      <div className={formatOnly ? "hidden" : undefined}>
        <h1 className="text-xl font-serif font-bold">New proforma</h1>
        <p className="text-xs text-muted-foreground">Leave the number empty to get the next one automatically.</p>
      </div>
      {copy && source.isLoading && <div className="p-8 text-center text-sm text-muted-foreground">Opening the proforma…</div>}
      {copy && source.error && <div className="p-8 text-center text-sm text-destructive">The proforma to copy could not be opened. {(source.error as Error).message}</div>}
      {(!copy || source.data) && <ApplicationForm key={`${copy}${currency}`} proforma initialValues={source.data ? copyOfProforma(source.data) : { invoice_currency: currency }} onSubmit={submit} />}
    </div>
  );
}
