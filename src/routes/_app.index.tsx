import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { ROLE_LABELS, useAuth, type AppRole } from "@/features/auth/auth-context";
import { ReviewBadge } from "@/features/proforma/review-panel";
import { FileCheck2, FilePlus2, FileText, CheckCircle2, XCircle, Clock, Ship, FileWarning, Bell } from "lucide-react";

export const Route = createFileRoute("/_app/")({
  component: Dashboard,
});

function Stat({ label, value, icon: Icon, tone = "primary" }: any) {
  const tones: Record<string, string> = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/15 text-warning-foreground",
    danger: "bg-destructive/10 text-destructive",
    muted: "bg-muted text-muted-foreground",
  };
  return (
    <div className="gov-panel p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded grid place-items-center ${tones[tone]}`}><Icon className="h-5 w-5" /></div>
      <div className="min-w-0">
        <div className="gov-label">{label}</div>
        <div className="text-2xl font-semibold tabular-nums">{value ?? "—"}</div>
      </div>
    </div>
  );
}

const PRIMARY = "inline-flex items-center gap-2 rounded-md bg-primary text-primary-foreground px-3.5 py-2 text-sm font-semibold shadow-[0_8px_20px_rgba(255,126,0,0.22)] hover:opacity-90";
const SECOND = "inline-flex items-center gap-2 rounded-md border bg-background px-3.5 py-2 text-sm font-medium hover:bg-accent";

/** Everyone has this page. The server sends each user only the work they may see. */
function Dashboard() {
  const { user, can, isAdmin } = useAuth();
  const applications = can(["applications.view", "applications.create"]);
  const proformas = can(["proforma.view", "proforma.create"]);
  const all = can("records.all");
  const whose = all ? "" : "My ";
  const load = <T,>(key: string, enabled: boolean) => ({ queryKey: ["dashboard", key], queryFn: () => api<T>(`/api/dashboard/${key}`), enabled, refetchInterval: 60000 });

  const { data: summary } = useQuery(load<any>("summary", applications));
  const { data: recent } = useQuery(load<any[]>("recent-applications", applications));
  const { data: pending } = useQuery(load<any[]>("pending-approvals", can("applications.approve")));
  const { data: pi } = useQuery(load<any>("proformas", proformas));
  const { data: team } = useQuery(load<any[]>("team", isAdmin));
  const { data: notes } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<{ items: any[]; unread: number }>("/api/notifications"),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-serif font-bold">{isAdmin ? "Dashboard" : `${user?.name}'s dashboard`}</h1>
          <p className="text-xs text-muted-foreground">{all ? "The work of every user" : "Only the work you made or were given"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can("proforma.create") && <Link to="/proforma/new" className={can("applications.create") ? SECOND : PRIMARY}><FilePlus2 className="h-4 w-4" /> New Proforma</Link>}
          {can("applications.create") && <Link to="/applications/new" className={PRIMARY}><FileText className="h-4 w-4" /> New Application</Link>}
          {isAdmin && <Link to="/admin/users" className={SECOND}>Add staff</Link>}
        </div>
      </div>

      {!applications && !proformas && (
        <div className="gov-panel p-8 text-center text-sm text-muted-foreground">Open a module from the side panel. If you need another one, ask the admin.</div>
      )}

      {proformas && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label={`${whose}Proformas`} value={pi?.total} icon={FileCheck2} />
            <Stat label="Waiting for review" value={pi?.waiting} icon={Clock} tone="warning" />
            <Stat label="Changes needed" value={pi?.changes} icon={FileWarning} tone="danger" />
            <Stat label="Approved" value={pi?.approved} icon={CheckCircle2} tone="success" />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ProformaTable title={isAdmin ? "Proformas to review" : "Proformas to correct"} rows={pi?.attention} empty={isAdmin ? "No proforma is waiting for you" : "Nothing to correct"} maker={all} />
            <ProformaTable title={`${whose}Recent Proformas`} rows={pi?.recent} empty="No proformas yet" maker={all} more={can("proforma.view")} />
          </div>
        </>
      )}

      {applications && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label={`${whose}Applications`} value={summary?.total} icon={FileText} />
          <Stat label="Draft" value={summary?.draft} icon={FileWarning} tone="muted" />
          <Stat label="Pending Approval" value={summary?.pending} icon={Clock} tone="warning" />
          <Stat label="Changes Required" value={summary?.changesRequired} icon={FileWarning} tone="warning" />
          <Stat label="Approved" value={summary?.approved} icon={CheckCircle2} tone="success" />
          <Stat label="In Progress" value={summary?.inProgress} icon={Ship} />
          <Stat label="Dispatched" value={summary?.dispatched} icon={Ship} />
          <Stat label="Rejected" value={summary?.rejected} icon={XCircle} tone="danger" />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          {applications && (
            <div className="gov-panel">
              <div className="gov-panel-header">
                <span>{whose}Recent Applications</span>
                {can("applications.view") && <Link to="/applications" className="text-primary text-xs font-medium hover:underline">View all →</Link>}
              </div>
              <div className="overflow-x-auto">
                <table className="gov-table">
                  <thead><tr><th>App No</th><th>Invoice</th><th>Consignee</th><th>Destination</th><th>Status</th></tr></thead>
                  <tbody>
                    {(recent ?? []).map((a: any) => (
                      <tr key={a.id}>
                        <td className="font-mono text-primary"><Link to="/applications/$id" params={{ id: a.id }} className="hover:underline">{a.app_no}</Link></td>
                        <td>{a.invoice_no ?? "—"}</td>
                        <td>{a.consignee_name ?? "—"}</td>
                        <td>{a.final_destination_text ?? "—"}</td>
                        <td><StatusBadge status={a.status} /></td>
                      </tr>
                    ))}
                    {!recent?.length && <tr><td colSpan={5} className="text-center py-10 text-muted-foreground text-sm">{recent ? "No applications yet." : "Loading…"}</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {isAdmin && (
            <div className="gov-panel">
              <div className="gov-panel-header"><span>Work of each user</span><Link to="/admin/users" className="text-primary text-xs font-medium hover:underline">Users & Roles →</Link></div>
              <div className="overflow-x-auto">
                <table className="gov-table">
                  <thead><tr><th>User</th><th>Role</th><th className="text-right">Proformas</th><th className="text-right">Waiting for review</th><th className="text-right">Changes needed</th><th className="text-right">Applications</th></tr></thead>
                  <tbody>
                    {(team ?? []).map((u) => (
                      <tr key={u.id}>
                        <td className="font-medium">{u.name}</td>
                        <td>{ROLE_LABELS[u.role as AppRole] ?? u.role}</td>
                        {[u.proformas, u.waiting, u.changes, u.applications].map((n, i) => <td key={i} className="text-right tabular-nums">{n}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
        <div className="space-y-4">
          {can("applications.approve") && (
            <div className="gov-panel">
              <div className="gov-panel-header"><span>Pending Approvals</span></div>
              <div className="p-3 text-sm">
                {(pending ?? []).slice(0, 6).map((a: any) => (
                  <Link key={a.id} to="/applications/$id" params={{ id: a.id }} className="flex justify-between py-1.5 border-b last:border-0 hover:text-primary">
                    <span className="font-mono text-xs">{a.app_no}</span>
                    <span className="text-xs">{a.consignee_name}</span>
                  </Link>
                ))}
                {!pending?.length && <div className="text-muted-foreground">Nothing waiting</div>}
              </div>
            </div>
          )}
          <div className="gov-panel">
            <div className="gov-panel-header"><span>Notifications</span><Bell className="h-4 w-4 text-muted-foreground" /></div>
            <div className="p-3 text-sm">
              {(notes?.items ?? []).slice(0, 5).map((n: any) => (
                <div key={n.id} className="py-1.5 border-b last:border-0">
                  <div className="text-xs font-medium">{n.title}</div>
                  <div className="text-[11px] text-muted-foreground">{n.message || n.body}</div>
                </div>
              ))}
              {!notes?.items?.length && <div className="text-muted-foreground">No notifications</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProformaTable({ title, rows, empty, maker, more }: { title: string; rows?: any[]; empty: string; maker: boolean; more?: boolean }) {
  return (
    <div className="gov-panel">
      <div className="gov-panel-header">
        <span>{title}</span>
        {more && <Link to="/proforma" className="text-primary text-xs font-medium hover:underline">View all →</Link>}
      </div>
      <div className="overflow-x-auto">
        <table className="gov-table">
          <thead><tr><th>Number</th><th>Buyer</th>{maker && <th>Made by</th>}<th>Review</th></tr></thead>
          <tbody>
            {(rows ?? []).map((r) => (
              <tr key={r.id}>
                <td><Link to="/proforma/$id" params={{ id: r.id }} className="font-medium text-primary hover:underline">{r.proforma_no}</Link></td>
                <td>{r.consignee_name}</td>
                {maker && <td>{r.created_by_name || "—"}</td>}
                <td><ReviewBadge status={r.review_status} /></td>
              </tr>
            ))}
            {!rows?.length && <tr><td colSpan={4} className="py-6 text-center text-sm text-muted-foreground">{rows ? empty : "Loading…"}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const key = String(status || "").toLowerCase();
  const map: Record<string, string> = {
    draft: "bg-muted text-muted-foreground",
    submitted: "bg-primary/10 text-primary",
    under_review: "bg-warning/15 text-warning-foreground",
    changes_required: "bg-warning/15 text-warning-foreground",
    approved: "bg-success/10 text-success",
    in_progress: "bg-primary/10 text-primary",
    ready_for_dispatch: "bg-primary/15 text-primary",
    dispatched: "bg-primary/15 text-primary",
    completed: "bg-success/10 text-success",
    rejected: "bg-destructive/10 text-destructive",
    cancelled: "bg-muted text-muted-foreground",
  };
  return <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${map[key] ?? "bg-muted"}`}>{String(status || "").replaceAll("_", " ")}</span>;
}
