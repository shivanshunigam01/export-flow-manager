import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/features/auth/auth-context";
import { useDollarRate } from "@/features/applications/form-options";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_app/fx")({ component: FxPage });

const day = (iso: string) => iso.split("-").reverse().join(".");

function FxPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const { data, error } = useDollarRate();
  const [date, setDate] = useState("");
  const [rate, setRate] = useState("");
  const [note, setNote] = useState("");

  if (!can("fx.manage") && !can("applications.view")) return <div className="p-8 text-sm">No access.</div>;
  if (error) return <div className="p-8 text-sm text-destructive">The rates could not be loaded. {(error as Error).message}</div>;
  if (!data) return <div className="p-8 text-sm">Loading…</div>;
  const chosen = date || data.date;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/api/fx-rates", { method: "POST", json: { rate_date: chosen, usd_inr: Number(rate), note } });
      toast.success(`Rate for ${day(chosen)} saved`);
      setRate("");
      setNote("");
      void qc.invalidateQueries({ queryKey: ["fx-rates"] });
    } catch (err: any) {
      toast.error(err.message ?? "The rate could not be saved");
    }
  }
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-serif font-bold">Daily dollar rate</h1>
        <p className="text-xs text-muted-foreground">Set the rate every day. New applications start with today's rate. Saved applications keep the rate they have.</p>
      </div>
      <div className={`gov-panel p-4 text-sm ${data.today ? "" : "border-amber-400 bg-amber-50"}`}>
        {data.today ? <>Today, {day(data.date)}: <b className="tabular-nums">1 USD = ₹{data.today.usd_inr}</b></> : <>The rate for today, {day(data.date)}, is not set yet. An older rate is not used in its place.</>}
      </div>
      {can("fx.manage") && (
        <form onSubmit={save} className="gov-panel grid gap-3 p-4 md:grid-cols-4">
          <div>
            <Label htmlFor="fx-date" className="gov-label">Date</Label>
            <Input id="fx-date" className="mt-1" type="date" max={data.date} value={chosen} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="fx-rate" className="gov-label">1 USD in ₹</Label>
            <Input id="fx-rate" autoFocus className="mt-1" type="number" step="0.0001" min="1" value={rate} onChange={(e) => setRate(e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="fx-note" className="gov-label">Note</Label>
            <Input id="fx-note" className="mt-1" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="md:col-span-4">
            <Button type="submit" disabled={!Number(rate)}>{data.items.some((r) => r.rate_date === chosen) ? "Change the rate" : "Save the rate"} for {day(chosen)}</Button>
          </div>
        </form>
      )}
      <div className="gov-panel overflow-x-auto">
        <table className="gov-table">
          <thead><tr><th>Date</th><th>1 USD in ₹</th><th>Set by</th><th>Note</th></tr></thead>
          <tbody>
            {data.items.map((r) => (
              <tr key={r.id}><td>{day(r.rate_date)}</td><td className="tabular-nums">{r.usd_inr}</td><td className="text-xs">{r.created_by_name || "—"}</td><td className="text-xs">{r.note || "—"}</td></tr>
            ))}
            {!data.items.length && <tr><td colSpan={4} className="py-8 text-center text-muted-foreground">No rates yet</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
