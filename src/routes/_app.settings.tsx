import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/features/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

type Sequence = { kind: string; next: number; example: string };
type Field = { key: string; label: string; hint?: string; long?: boolean; options?: [string, string][] };
const GROUPS: { title: string; fields: Field[] }[] = [
  {
    title: "Registration numbers",
    fields: [
      { key: "iec", label: "IEC No" },
      { key: "aeo", label: "AEO No" },
      { key: "gstin", label: "GST No" },
      { key: "bin", label: "BIN No" },
      { key: "lutNo", label: "LUT No and date" },
    ],
  },
  {
    title: "Number formats",
    fields: [
      { key: "invoicePattern", label: "Invoice number", hint: "{no} is the running number. For example EXP {no} gives EXP 83" },
      { key: "inrPattern", label: "INR invoice number" },
      { key: "proformaPattern", label: "Proforma number" },
      { key: "inrNumberMode", label: "INR invoice numbers", options: [["own", "Have their own running number"], ["same", "Are the same as the invoice number"]] },
    ],
  },
  {
    title: "Company",
    fields: [
      { key: "companyName", label: "Company name" },
      { key: "documentYear", label: "Document year", hint: "For example 2025-26" },
      { key: "exporterAddress", label: "Exporter address on invoices", long: true },
      { key: "letterheadAddress", label: "Shipper address on the VGM", long: true },
    ],
  },
  {
    title: "Invoice wording",
    fields: [
      { key: "stateOfOrigin", label: "State of origin and district" },
      { key: "igstBondText", label: "Bond / IGST line" },
      { key: "declaration", label: "Declaration", long: true },
    ],
  },
  {
    title: "Annexure and VGM",
    fields: [
      { key: "commissionerate", label: "Commissionerate / Division / Range", hint: "Separate with /" },
      { key: "branchCode", label: "Branch code" },
      { key: "examiningOfficer", label: "Examining officer" },
      { key: "permissionNo", label: "Permission No" },
      { key: "vgmOfficial", label: "Official authorised to sign" },
      { key: "vgmContact", label: "24 x 7 contact details", hint: "Left empty, the official's name is printed" },
    ],
  },
];

function SettingsPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const { data, error } = useQuery({ queryKey: ["settings"], queryFn: () => api<Record<string, any>>("/api/settings") });
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const changed = Object.keys(changes).some((k) => changes[k] !== (data?.[k] ?? ""));

  if (!can("settings.manage")) return <div className="p-8 text-sm">Only administrators can change company settings.</div>;
  if (error) return <div className="p-8 text-sm">Company settings could not be loaded. {(error as Error).message}</div>;
  if (!data) return <div className="p-8 text-sm">Loading…</div>;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const saved = await api<Record<string, any>>("/api/settings", { method: "PATCH", json: changes });
      qc.setQueryData(["settings"], saved);
      setChanges({});
      void qc.invalidateQueries({ queryKey: ["sequences"] });
      toast.success("Settings saved. New applications will use these details.");
    } catch (err: any) {
      toast.error(err.message ?? "Settings could not be saved");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
    <form onSubmit={save} className="space-y-4">
      <div>
        <h1 className="text-xl font-serif font-bold">Company Settings</h1>
        <p className="text-xs text-muted-foreground">
          Every new application starts with these details. Applications already saved keep their own, and you can still change any of them on the sheet for one application.
        </p>
      </div>
      {GROUPS.map((group) => (
        <fieldset key={group.title} className="gov-panel p-4">
          <h2 className="mb-3 text-sm font-semibold">{group.title}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {group.fields.map(({ key, label, hint, long, options }) => {
              const props = {
                id: `setting-${key}`,
                className: "mt-1",
                value: changes[key] ?? data[key] ?? "",
                onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setChanges((c) => ({ ...c, [key]: e.target.value })),
              };
              return (
                <div key={key} className={long ? "md:col-span-2" : undefined}>
                  <Label htmlFor={props.id} className="gov-label">{label}</Label>
                  {options ? <select {...(props as any)} className="mt-1 h-9 w-full rounded border border-input bg-background px-2 text-sm">{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select> : long ? <Textarea rows={2} {...props} /> : <Input {...props} />}
                  {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      <Button type="submit" disabled={busy || !changed}>{busy ? "Saving…" : "Save settings"}</Button>
    </form>
    <NextNumbers />
    </div>
  );
}

const SEQUENCE_LABEL: Record<string, string> = { invoice: "Next invoice number", inr_invoice: "Next INR invoice number", proforma: "Next proforma number" };

/** Where the automatic numbers go on from. Numbers already in use are skipped. */
function NextNumbers() {
  const qc = useQueryClient();
  const { data, error } = useQuery({ queryKey: ["sequences"], queryFn: () => api<Sequence[]>("/api/settings/sequences") });
  const [typed, setTyped] = useState<Record<string, string>>({});
  async function save(kind: string) {
    try {
      qc.setQueryData(["sequences"], await api<Sequence[]>("/api/settings/sequences", { method: "PUT", json: { kind, next: Number(typed[kind]) } }));
      setTyped(({ [kind]: _, ...rest }) => rest);
      toast.success("Next number saved");
    } catch (e: any) {
      toast.error(e.message ?? "The number could not be saved");
    }
  }
  return (
    <section className="gov-panel p-4">
      <h2 className="text-sm font-semibold">Next automatic numbers</h2>
      <p className="mb-3 text-xs text-muted-foreground">Numbers go up by one. A number that is already used is skipped.</p>
      {error && <p className="text-xs text-destructive">The numbers could not be loaded. {(error as Error).message}</p>}
      <div className="grid gap-3 md:grid-cols-3">
        {(data ?? []).filter((s) => SEQUENCE_LABEL[s.kind]).map((s) => {
          const value = typed[s.kind] ?? String(s.next);
          return (
            <form key={s.kind} onSubmit={(e) => { e.preventDefault(); void save(s.kind); }}>
              <Label htmlFor={`next-${s.kind}`} className="gov-label">{SEQUENCE_LABEL[s.kind]}</Label>
              <div className="mt-1 flex gap-2">
                <Input id={`next-${s.kind}`} type="number" min="1" step="1" value={value} onChange={(e) => setTyped((t) => ({ ...t, [s.kind]: e.target.value }))} />
                <Button type="submit" variant="outline" disabled={!value || value === String(s.next)}>Save</Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Printed as {s.example}</p>
            </form>
          );
        })}
      </div>
    </section>
  );
}
