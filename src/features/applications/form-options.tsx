import type { UseFormReturn } from "react-hook-form";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/features/auth/auth-context";
import { useMaster } from "./application-form";
import type { ApplicationForm } from "./schema";
import type { Totals } from "./sheet-editor";

type FormProps = { form: UseFormReturn<ApplicationForm>; disabled?: boolean };
const BOX = "h-7 rounded border border-input bg-background px-2 text-xs";
const DOLLAR_RATE = "Dollar rate";
const RED = "border-red-600 bg-red-50 ring-1 ring-red-600";
const money = (n: number) => Math.round(n * 100) / 100;

export type FxRate = { id: string; rate_date: string; usd_inr: number; note?: string; created_by_name?: string };
export function useDollarRate() {
  return useQuery({ queryKey: ["fx-rates"], queryFn: () => api<{ items: FxRate[]; date: string; today: FxRate | null }>("/api/fx-rates") });
}

/** The dollar rate for this one document, next to today's rate so an old one is noticed. */
export function DollarRate({ form, disabled, proforma }: FormProps & { proforma?: boolean }) {
  const { can } = useAuth();
  const { data } = useDollarRate();
  const rate = Number(form.watch("exchange_rate")) || 0;
  const today = data?.today?.usd_inr;
  const needed = Boolean(proforma) && !disabled && cifMissing(form.getValues()).includes(DOLLAR_RATE);
  if (!proforma && (form.watch("invoice_currency") || "USD") !== "USD") return null;

  function change(next: number | null) {
    // Rupee rates that came from a dollar rate move with it. Rates typed by hand stay.
    if (proforma) {
      form.getValues("items").forEach((it, i) => {
        if (it.usd_rate && next && (!it.rate || Number(it.rate) === money(it.usd_rate * rate))) form.setValue(`items.${i}.rate`, money(it.usd_rate * next), { shouldDirty: true });
      });
    }
    form.setValue("exchange_rate", next, { shouldDirty: true });
  }
  return (
    <div className="flex items-center gap-2">
      <label className="flex items-center gap-1.5">
        <span className="font-medium">1 USD = ₹</span>
        <input aria-label="Dollar rate for this document" inputMode="decimal" type="number" step="0.01" min="0" disabled={disabled} aria-invalid={needed} className={`${BOX} w-24 tabular-nums ${needed ? RED : ""}`} value={form.watch("exchange_rate") ?? ""} onChange={(e) => change(e.target.value === "" ? null : Number(e.target.value))} />
      </label>
      {data && !today && (
        <span className="text-amber-800">
          Today's rate is not set.{" "}
          {can("fx.manage") && <Link to="/fx" className="font-medium underline">Set it</Link>}
        </span>
      )}
      {today != null && today !== rate && !disabled && (
        <button type="button" className="rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-900 hover:bg-amber-200" onClick={() => change(today)}>Today is ₹{today}. Use it</button>
      )}
      {today != null && today === rate && <span className="text-muted-foreground">Today's rate</span>}
    </div>
  );
}

/** IGST for one invoice. The USD and the INR invoice keep separate choices. */
export function IgstOption({ form, disabled, inr, proforma }: FormProps & { inr?: boolean; proforma?: boolean }) {
  const on = inr ? "inr_igst_on" : "igst_on";
  const percent = inr ? "inr_igst_percent" : "igst_percent";
  const invoice = proforma ? "proforma" : inr ? "INR invoice" : "USD invoice";
  const needsRate = !proforma || form.watch("invoice_currency") !== "INR";
  const active = form.watch(on) === true;
  const value = form.watch(percent);
  return (
    <div className="flex items-center gap-2">
      <Toggle label={`IGST on ${invoice}`} disabled={disabled} value={active ? "yes" : "no"} onChange={(v) => form.setValue(on, v === "yes", { shouldDirty: true })} options={[["yes", "Yes"], ["no", "No"]]} />
      {active && (
        <label className="flex items-center gap-1">
          <input aria-label={`IGST percent on the ${invoice}`} inputMode="decimal" type="number" step="0.01" min="0" max="100" disabled={disabled} className={`${BOX} w-16 tabular-nums`} value={value ?? ""} onChange={(e) => form.setValue(percent, e.target.value === "" ? null : Math.min(100, Math.max(0, Number(e.target.value))), { shouldDirty: true })} />
          <span className="font-medium">%</span>
        </label>
      )}
      {active && needsRate && !Number(form.watch("exchange_rate")) && <span className="text-amber-800">Enter the dollar rate to calculate it.</span>}
      {active && !Number(value) && <span className="text-amber-800">Enter the IGST percentage.</span>}
    </div>
  );
}

export const isCif = (terms?: string | null) => /\bCIF\b/i.test(terms ?? "");

const CIF_CHARGES = [
  ["cif_freight", "Freight", "Freight included in the CIF price"],
  ["cif_insurance", "Insurance", "Insurance included in the CIF price"],
  ["other_charge", "Other charges", "Other charges added to the total"],
] as const;
const notEntered = (value: unknown) => value == null || value === "";

/** What still has to be entered on a CIF proforma. An amount of 0 counts as entered. */
export function cifMissing(form: Pick<ApplicationForm, "export_terms" | "invoice_currency" | "exchange_rate" | "igst_on" | "igst_percent" | "cif_freight" | "cif_insurance" | "other_charge">) {
  if (!isCif(form.export_terms)) return [];
  const missing: string[] = CIF_CHARGES.filter(([path]) => notEntered(form[path])).map(([, label]) => label);
  if (form.igst_on && !Number(form.igst_percent)) missing.push("IGST %");
  if (form.igst_on && form.invoice_currency !== "INR" && !Number(form.exchange_rate)) missing.push(DOLLAR_RATE);
  return missing;
}

/** Choosing CIF switches on the IGST and the charges, and asks for each amount. Leaving CIF takes them off again. */
export function switchCif(form: UseFormReturn<ApplicationForm>, on: boolean) {
  const set = (path: any, value: any) => form.setValue(path, value, { shouldDirty: true });
  set("igst_on", on);
  set("charges_on", on);
  if (!on) return;
  if (!Number(form.getValues("igst_percent"))) set("igst_percent", 18);
  for (const [path] of CIF_CHARGES) if (!Number(form.getValues(path))) set(path, null);
}

/** The red line above the charges, until every one of them is entered. */
export function CifReminder({ missing }: { missing: string[] }) {
  if (!missing.length) return null;
  return (
    <p role="alert" className="mb-2 border-l-4 border-t-2 border-red-600 bg-red-50 px-2 py-1 text-xs font-medium text-red-700">
      CIF: enter {missing.join(", ")} before going on. Type 0 where there is none.
    </p>
  );
}

/** What a CIF price already includes, the IGST on its rupee value and the transit note of a proforma. */
export function CifOptions({ form, disabled, cif }: FormProps & { cif?: Totals["cif"] }) {
  if (!isCif(form.watch("export_terms"))) return null;
  const currency = form.watch("invoice_currency") || "USD";
  function enterCharge(path: (typeof CIF_CHARGES)[number][0], typed: string) {
    form.setValue(path, typed === "" ? null : Math.max(0, Number(typed) || 0), { shouldDirty: true });
    // Proformas saved before this choice have it off, which would leave the amount out.
    if (path === "other_charge" && Number(typed) > 0) form.setValue("charges_on", true, { shouldDirty: true });
  }
  const rupees = (n: number) => `₹ ${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return (
    <>
      {CIF_CHARGES.map(([path, label, hint]) => (
        <label key={path} className="flex items-center gap-1.5">
          <span className="font-medium">{label} ({currency})</span>
          <input aria-label={hint} title={hint} aria-invalid={notEntered(form.watch(path))} inputMode="decimal" type="number" step="0.01" min="0" disabled={disabled} className={`${BOX} w-20 tabular-nums ${notEntered(form.watch(path)) ? RED : ""}`} value={form.watch(path) ?? ""} onChange={(e) => enterCharge(path, e.target.value)} />
        </label>
      ))}
      <IgstOption form={form} disabled={disabled} proforma />
      <label className="flex items-center gap-1.5">
        <span className="font-medium">Transit note</span>
        <input disabled={disabled} className={`${BOX} w-60`} placeholder="GOODS IN TRANSIT TO ETHIOPIA" value={form.watch("transit_note") ?? ""} onChange={(e) => form.setValue("transit_note", e.target.value, { shouldDirty: true })} />
      </label>
      {cif && cif.inr > 0 && <span>INR value <b className="tabular-nums">{rupees(cif.inr)}</b></span>}
      {cif?.igst && <span>IGST {cif.igst.percent}% <b className="tabular-nums">{rupees(cif.igst.tax)}</b></span>}
    </>
  );
}

/** Loading and other charges for one invoice, added to that invoice's total only. */
export function ChargesOption({ form, disabled, inr }: FormProps & { inr?: boolean }) {
  const on = inr ? "inr_charges_on" : "charges_on";
  const invoice = inr ? "INR invoice" : "USD invoice";
  const active = form.watch(on) === true;
  const currency = form.watch("invoice_currency") || "USD";
  const fields = inr ? ([["inr_loading_charge", "Loading"], ["inr_other_charge", "Other"]] as const) : ([["loading_charge", "Loading"], ["other_charge", "Other"]] as const);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Toggle label={`Charges on ${invoice}`} disabled={disabled} value={active ? "yes" : "no"} onChange={(v) => form.setValue(on, v === "yes", { shouldDirty: true })} options={[["yes", "Yes"], ["no", "No"]]} />
      {active && fields.map(([path, label]) => (
        <label key={path} className="flex items-center gap-1">
          <span>{label} ({currency})</span>
          <input aria-label={`${label} charge on the ${invoice}`} inputMode="decimal" type="number" step="0.01" min="0" disabled={disabled} className={`${BOX} w-20 tabular-nums`} value={form.watch(path) || ""} onChange={(e) => form.setValue(path, e.target.value === "" ? null : Math.max(0, Number(e.target.value)), { shouldDirty: true })} />
        </label>
      ))}
    </div>
  );
}

export function useAddLoad() {
  const qc = useQueryClient();
  return async (name: string) => {
    try {
      await api("/api/masters/loads", { method: "POST", json: { name: name.trim() } });
      await qc.invalidateQueries({ queryKey: ["master", "loads"] });
      return true;
    } catch (e: any) {
      toast.error(e.message ?? "The load number could not be saved");
      return false;
    }
  };
}

export function LoadNumber({ form, disabled }: FormProps) {
  const { can } = useAuth();
  const { data: loads } = useMaster("loads");
  const addLoad = useAddLoad();
  const value = form.watch("load_no") || "";
  const set = (v: string) => form.setValue("load_no", v, { shouldDirty: true });
  async function pick(v: string) {
    if (v !== "+new") return set(v);
    const name = window.prompt("New load number")?.trim();
    if (name && (await addLoad(name))) set(name);
  }
  return (
    <label className="flex items-center gap-1.5">
      <span className="font-medium">Load number</span>
      <select disabled={disabled} className={`${BOX} min-w-36`} value={value} onChange={(e) => void pick(e.target.value)}>
        <option value="">None</option>
        {value && !loads?.some((l) => l.name === value) && <option value={value}>{value}</option>}
        {(loads ?? []).map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
        {can("loads.create") && <option value="+new">+ Add a load number…</option>}
      </select>
    </label>
  );
}

const rupeeCountry = (text: string) => /nepal|bhutan/i.test(text);

/** Currency and bank choice of a proforma. */
export function ProformaOptions({ form, disabled }: FormProps) {
  const currency = form.watch("invoice_currency") === "INR" ? "INR" : "USD";
  const destination = form.watch("final_destination_text");
  const bank = form.watch("show_bank") !== false;
  const set = (path: any, value: any) => form.setValue(path, value, { shouldDirty: true });

  function switchTo(next: string) {
    if (next === currency) return;
    const ex = Number(form.getValues("exchange_rate")) || 0;
    form.getValues("items").forEach((it, i) => {
      if (!it.rate) return;
      if (next === "INR") {
        set(`items.${i}.usd_rate`, it.rate);
        set(`items.${i}.rate`, ex ? money(Number(it.rate) * ex) : null);
      } else {
        set(`items.${i}.rate`, it.usd_rate || (ex ? money(Number(it.rate) / ex) : null));
        set(`items.${i}.usd_rate`, null);
      }
    });
    set("invoice_currency", next);
    if (next === "INR" && destination && !rupeeCountry(destination)) {
      set("final_destination_text", "");
      set("country_id", "");
    }
  }
  return (
    <>
      <Toggle label="Currency" disabled={disabled} value={currency} onChange={switchTo} options={[["USD", "USD"], ["INR", "INR"]]} />
      <Toggle label="Bank details" disabled={disabled} value={bank ? "yes" : "no"} onChange={(v) => set("show_bank", v === "yes")} options={[["yes", "Yes"], ["no", "No"]]} />
      {currency === "INR" && !rupeeCountry(destination) && (
        <span className="flex items-center gap-1.5 text-amber-800">
          INR is only for Nepal and Bhutan. Deliver to:
          {["NEPAL", "BHUTAN"].map((c) => (
            <button key={c} type="button" disabled={disabled} className="rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-900 hover:bg-amber-200" onClick={() => { set("final_destination_text", c); set("country_id", c); }}>{c}</button>
          ))}
        </span>
      )}
    </>
  );
}

function Toggle({ label, value, options, onChange, disabled }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-1.5">
      <span className="font-medium">{label}</span>
      <span className="inline-flex overflow-hidden rounded border border-input">
        {options.map(([v, text]) => (
          <button key={v} type="button" role="radio" aria-checked={v === value} disabled={disabled} onClick={() => onChange(v)} className={`px-3 py-1 ${v === value ? "bg-primary font-medium text-primary-foreground" : "bg-background hover:bg-muted"}`}>{text}</button>
        ))}
      </span>
    </div>
  );
}
