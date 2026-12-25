import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/features/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

/** Application, invoice and INR invoice numbers. An admin can change or give them here. */
export function NumbersPanel({ app, needsSave }: { app: any; needsSave: () => boolean }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const admin = user?.role === "admin" || user?.role === "super_admin";
  const [open, setOpen] = useState(false);

  async function give(type: "invoice" | "inr_invoice") {
    if (needsSave()) return;
    try {
      const saved = await api<any>(`/api/applications/${app.id}/next-number`, { method: "POST", json: { type } });
      toast.success(`${type === "invoice" ? "Invoice" : "INR invoice"} number ${type === "invoice" ? saved.invoice_no : saved.inr_invoice_no} given`);
      void qc.invalidateQueries({ queryKey: ["app", app.id] });
    } catch (e: any) {
      toast.error(e.message ?? "The number could not be given");
    }
  }
  const later = <span className="text-muted-foreground">given when issued</span>;
  return (
    <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs">
      <Item label="Application number">
        <span className="font-mono">{app.app_no}</span>
        {admin && <button type="button" aria-label="Change application number" title="Change application number" className="rounded p-1 text-primary hover:bg-primary/10" onClick={() => setOpen(true)}><Pencil className="h-3 w-3" /></button>}
      </Item>
      <Item label="Invoice number">{app.invoice_no || later}{admin && !app.invoice_no && <Give onClick={() => give("invoice")} />}</Item>
      <Item label="INR invoice number">{app.inr_invoice_no || later}{admin && !app.inr_invoice_no && <Give onClick={() => give("inr_invoice")} />}</Item>
      {open && <ChangeNumber app={app} onClose={() => setOpen(false)} />}
    </dl>
  );
}

const Item = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-center gap-1.5"><dt className="text-muted-foreground">{label}:</dt><dd className="flex items-center gap-1.5 font-medium">{children}</dd></div>
);
const Give = ({ onClick }: { onClick: () => void }) => <button type="button" className="font-medium text-primary underline" onClick={onClick}>Give now</button>;

function ChangeNumber({ app, onClose }: { app: any; onClose: () => void }) {
  const qc = useQueryClient();
  const [value, setValue] = useState<string>(app.app_no);
  const [check, setCheck] = useState<{ value: string; problem: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const typed = value.trim().toUpperCase();
  const same = typed === app.app_no;

  useEffect(() => {
    if (!typed || same) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await api<{ problem: string }>(`/api/applications/${app.id}/app-no?value=${encodeURIComponent(typed)}`, { signal: stop.signal });
        setCheck({ value: typed, problem: r.problem });
      } catch {
        // The number is checked again when saving.
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [typed, same, app.id]);
  const known = check?.value === typed ? check : null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const saved = await api<any>(`/api/applications/${app.id}/app-no`, { method: "POST", json: { app_no: typed } });
      toast.success(`Application number is now ${saved.app_no}`);
      void qc.invalidateQueries({ queryKey: ["app", app.id] });
      void qc.invalidateQueries({ queryKey: ["applications-list"] });
      onClose();
    } catch (err: any) {
      setCheck({ value: typed, problem: err.message ?? "The number could not be saved" });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <form onSubmit={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Change application number</DialogTitle>
            <DialogDescription>Now {app.app_no}. Every application needs its own number.</DialogDescription>
          </DialogHeader>
          <div>
            <Input autoFocus aria-label="New application number" aria-invalid={Boolean(known?.problem)} value={value} maxLength={30} onChange={(e) => setValue(e.target.value)} className={known?.problem ? "border-destructive" : ""} />
            <p role="status" className={`mt-1.5 min-h-5 text-xs ${known?.problem ? "text-destructive" : "text-green-700"}`}>{!same && known && (known.problem || `${typed} is free`)}</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy || !typed || same || Boolean(known?.problem)}>Save number</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
