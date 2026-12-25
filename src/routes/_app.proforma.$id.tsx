import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/features/auth/auth-context";
import { useFormatView } from "@/features/layout/format-view";
import { Button } from "@/components/ui/button";
import { ApplicationForm } from "@/features/applications/application-form";
import { savePayload, type ApplicationForm as FormValues } from "@/features/applications/schema";

export const Route = createFileRoute("/_app/proforma/$id")({ component: ProformaPage });

function ProformaPage() {
  const { id } = Route.useParams();
  const { can } = useAuth();
  const qc = useQueryClient();
  const formatOnly = useFormatView();
  const { data, error } = useQuery({ queryKey: ["proforma", id], queryFn: () => api<any>(`/api/proformas/${id}`) });
  if (error) return <div className="p-8 text-center text-sm text-destructive">The proforma could not be opened. {(error as Error).message}</div>;
  if (!data) return <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>;

  async function save(form: FormValues) {
    try {
      const saved = await api<any>(`/api/proformas/${id}`, { method: "PATCH", json: savePayload(form, { version: data.version }) });
      qc.setQueryData(["proforma", id], saved);
      void qc.invalidateQueries({ queryKey: ["proformas"] });
      toast.success("Saved");
    } catch (e: any) {
      toast.error(e.message ?? "The proforma could not be saved");
      return false;
    }
  }
  return (
    <div className="space-y-4">
      <div className={formatOnly ? "hidden" : "flex flex-wrap items-end justify-between gap-3"}>
        <div>
          <h1 className="text-xl font-serif font-bold">Proforma {data.proforma_no}</h1>
          <p className="text-xs text-muted-foreground">{data.consignee_name}{data.created_by_name && ` · made by ${data.created_by_name}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild><Link to="/proforma">All proformas</Link></Button>
          {can("applications.create") && (
            <>
              <Button variant="outline" size="sm" asChild><Link to="/proforma/new" search={{ copy: id }}>Make a copy</Link></Button>
              <Button variant="outline" size="sm" asChild><Link to="/applications/new" search={{ pi: id }}>Start an application</Link></Button>
            </>
          )}
        </div>
      </div>
      <ApplicationForm key={id} proforma recordId={id} appNo={data.proforma_no} initialValues={data} revision={data.version} onSubmit={save} readOnly={!can("applications.edit")} />
    </div>
  );
}
