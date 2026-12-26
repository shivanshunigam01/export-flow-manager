import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { ReviewBadge } from "@/features/proforma/review-panel";
import { useAuth } from "@/features/auth/auth-context";
import { ListPagination } from "@/features/applications/list-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_app/proforma/")({ component: ProformaList });

const day = (v?: string) => {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(v ?? "");
  return iso ? `${iso[3]}.${iso[2]}.${iso[1]}` : v || "—";
};

function ProformaList() {
  const { can } = useAuth();
  const all = can("records.all");
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { data, error, isLoading } = useQuery({
    queryKey: ["proformas", q, page, pageSize],
    queryFn: () => api<{ items: any[]; total: number }>(`/api/proformas?${new URLSearchParams({ search: q, page: String(page), limit: String(pageSize) })}`),
    placeholderData: keepPreviousData,
  });

  async function remove(row: any) {
    if (!window.confirm(`Delete proforma ${row.proforma_no}?`)) return;
    try {
      await api(`/api/proformas/${row.id}`, { method: "DELETE" });
      toast.success("Proforma deleted");
      void qc.invalidateQueries({ queryKey: ["proformas"] });
    } catch (e: any) {
      toast.error(e.message ?? "The proforma could not be deleted");
    }
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-serif font-bold">Proforma</h1>
          <p className="text-xs text-muted-foreground">Proforma invoices in dollars, or in rupees for Nepal and Bhutan.</p>
        </div>
        {can("proforma.create") && (
          <div className="flex gap-2">
            <Button onClick={() => navigate({ to: "/proforma/new" })}><Plus className="mr-1 h-4 w-4" /> USD proforma</Button>
            <Button variant="outline" onClick={() => navigate({ to: "/proforma/new", search: { currency: "INR" } })}><Plus className="mr-1 h-4 w-4" /> INR proforma</Button>
          </div>
        )}
      </div>
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input aria-label="Search proformas" className="h-9 pl-8" placeholder="Number, buyer or country" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      </div>
      <div className="gov-panel overflow-x-auto">
        <table className="gov-table">
          <thead><tr><th>Number</th><th>Date</th><th>Buyer</th><th>Destination</th><th className="text-right">Total</th><th>Bank details</th>{all && <th>Made by</th>}<th>Review</th><th className="text-right">Actions</th></tr></thead>
          <tbody>
            {(data?.items ?? []).map((row) => (
              <tr key={row.id}>
                <td><Link to="/proforma/$id" params={{ id: row.id }} className="font-medium text-primary underline">{row.proforma_no}</Link></td>
                <td>{day(row.proforma_date)}</td>
                <td>{row.consignee_name}</td>
                <td>{row.final_destination_text || "—"}</td>
                <td className="text-right tabular-nums">{row.invoice_currency || "USD"} {Number(row.total_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                <td>{row.show_bank === false ? "No" : "Yes"}</td>
                {all && <td>{row.created_by_name || "—"}</td>}
                <td><ReviewBadge status={row.review_status} /></td>
                <td className="whitespace-nowrap text-right">
                  {can("proforma.create") && <Button variant="ghost" size="icon" title="Make a copy" aria-label={`Copy proforma ${row.proforma_no}`} onClick={() => navigate({ to: "/proforma/new", search: { copy: row.id } })}><Copy className="h-3.5 w-3.5" /></Button>}
                  {can("proforma.delete") && <Button variant="ghost" size="icon" title="Delete" aria-label={`Delete proforma ${row.proforma_no}`} onClick={() => remove(row)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>}
                </td>
              </tr>
            ))}
            {(isLoading || error || !data?.items.length) && <tr><td colSpan={9} className="py-8 text-center text-muted-foreground">{isLoading ? "Loading…" : error ? `Proformas could not be loaded. ${(error as Error).message}` : q ? "No proforma matches" : "No proformas yet"}</td></tr>}
          </tbody>
        </table>
      </div>
      <ListPagination noun="proforma" page={page} pageSize={pageSize} total={data?.total ?? 0} onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }} />
    </div>
  );
}
