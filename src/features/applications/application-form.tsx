import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, FileSpreadsheet, FileText, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-context";
import { api, fetchPreview } from "@/lib/api";
import { askToOpenTab, openTab } from "@/lib/new-tab";
import { applicationPayload, emptyRow, formValues, FROM_SETTINGS, joinList, piecesPer, splitList, type ApplicationForm } from "./schema";
import { ChargesOption, cifMissing, CifOptions, CifReminder, DollarRate, isCif, switchCif, IgstOption, LoadNumber, ProformaOptions, useDollarRate } from "./form-options";
import { supplierNames, toggleSupplier } from "./parties";
import { OPTIONAL_LISTS, SheetEditor, type ListName, type PickOption, type SheetKind, type Totals } from "./sheet-editor";
import { ColourGuide } from "./field-source";
import { useFormatView } from "@/features/layout/format-view";
import { OtherDetails } from "./other-details";

const PARTIES: { list: ListName; label: string }[] = [{ list: "other_consignees", label: "Consignee" }, { list: "other_notify", label: "Notify party" }];
const PROFORMA_SHEET = { key: "proforma" as const, label: "Proforma", add: [{ list: "items" as const, label: "Product" }, { list: "containers" as const, label: "Container" }] };
const SHEETS: { key: SheetKind; label: string; add: { list: ListName; label: string }[] }[] = [
  { key: "invoice", label: "USD Invoice", add: [{ list: "items", label: "Product" }, { list: "containers", label: "Container" }, ...PARTIES] },
  { key: "inr_invoice", label: "INR Invoice", add: [{ list: "items", label: "Product" }, { list: "containers", label: "Container" }, ...PARTIES] },
  { key: "packing_list", label: "Packing List", add: [{ list: "items", label: "Product" }, { list: "packing_lines", label: "Weight row" }, ...PARTIES] },
  { key: "annexure", label: "Annexure", add: [{ list: "gst_bills", label: "Bill" }, { list: "containers", label: "Container" }] },
  { key: "vgm", label: "VGM", add: [{ list: "containers", label: "Container" }] },
];
export type FormTab = SheetKind | "other";

const fixed = (...values: string[]): PickOption[] => values.map((value) => ({ value, label: value }));
const FIXED: Record<string, PickOption[]> = {
  unit: fixed("SET", "PCS"),
  export_terms: fixed("CIF", "FOB", "CFR", "CNF", "EXW"),
  currency: fixed("USD", "EUR", "GBP", "AED", "INR"),
  container_quantity: fixed("1x40 FT", "1x20 FT", "1x40 HC"),
  container_size: fixed("40 FT", "20 FT", "40 HC"),
  pi_note: fixed("1ST CONTAINER", "2ND CONTAINER", "3RD CONTAINER", "4TH CONTAINER", "5TH CONTAINER"),
  container_type: fixed("NORMAL", "REEFER", "HAZARDOUS", "OTHERS"),
};

/** Numbers the system gives out. Only an admin may change them. */
const ADMIN_FIELDS = ["invoice_no", "inr_invoice_no", "inr_invoice_date"];
const RUPEE_COUNTRIES = fixed("NEPAL", "BHUTAN");

interface Props {
  /** Shows the proforma sheet on its own instead of the application's papers. */
  proforma?: boolean;
  initialValues?: Partial<ApplicationForm>;
  appNo?: string;
  /** The saved record, so its sheet can be opened in a tab of its own. */
  recordId?: string;
  /** Changes whenever the saved record changes, so the sheet can pick up numbers issued by the server. */
  revision?: string | number;
  /** Returns false when saving failed, and the id of a record that was just made. */
  onSubmit: (data: ApplicationForm) => Promise<string | boolean | void>;
  onDirtyChange?: (dirty: boolean) => void;
  submitting?: boolean;
  readOnly?: boolean;
  tab?: FormTab;
  onTabChange?: (tab: FormTab) => void;
}

export function ApplicationForm({ proforma, initialValues, appNo, recordId, revision, onSubmit, onDirtyChange, submitting, readOnly, tab: givenTab, onTabChange }: Props) {
  const formatOnly = useFormatView();
  const [ownTab, setOwnTab] = useState<FormTab>("invoice");
  const tab = proforma ? "proforma" : (givenTab ?? ownTab);
  const setTab = onTabChange ?? setOwnTab;
  const [totals, setTotals] = useState<Totals | null>(null);
  const [busy, setBusy] = useState("");
  const { can, user } = useAuth();
  const admin = user?.role === "admin" || user?.role === "super_admin";
  const locked = useCallback((path: string) => !admin && ADMIN_FIELDS.includes(path), [admin]);
  const form = useForm<ApplicationForm>({ defaultValues: formValues(initialValues) });
  const { setValue, getValues, reset, handleSubmit, formState } = form;
  const dirty = formState.isDirty;

  useEffect(() => {
    if (revision != null && !getValuesDirty()) reset(formValues(initialValues));
    function getValuesDirty() {
      return form.formState.isDirty;
    }
  }, [revision]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => onDirtyChange?.(dirty), [dirty]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /** Fills in starting values. They do not count as unsaved changes. */
  const prefill = useCallback(
    (next: Partial<ApplicationForm>) => {
      if (!form.formState.isDirty) reset({ ...getValues(), ...next });
      else for (const [k, v] of Object.entries(next)) setValue(k as any, v as any);
    },
    [form, getValues, reset, setValue],
  );

  const { data: customers } = useMaster("customers");
  const { data: products } = useMaster("products");
  const { data: countries } = useMaster("countries");
  const { data: ports } = useMaster("ports");
  const { data: suppliers } = useMaster("suppliers");
  const { data: banks } = useMaster("banks");
  const { data: notes } = useMaster("sample_notes");
  const { data: hsnCodes } = useMaster("hsn_codes");
  const today = useDollarRate().data?.today?.usd_inr;

  // Only today's rate is filled in. When none is set for today, the rate stays empty.
  useEffect(() => {
    if (!appNo && !getValues("exchange_rate") && today) prefill({ exchange_rate: today });
  }, [appNo, today, getValues, prefill]);

  // A new application starts with the company details from Settings. A saved one keeps its own.
  const { data: company } = useQuery({ queryKey: ["settings"], queryFn: () => api<Record<string, string>>("/api/settings"), enabled: !appNo });
  const filled = useRef<Record<string, string>>({});
  useEffect(() => {
    if (!company || appNo) return;
    const next: Record<string, string> = {};
    for (const [field, key] of Object.entries(FROM_SETTINGS) as [keyof typeof FROM_SETTINGS, string][]) {
      const now = getValues(field);
      if (now && now !== filled.current[field]) continue; // typed by the user
      filled.current[field] = company[key] ?? "";
      next[field] = filled.current[field];
    }
    prefill(next as Partial<ApplicationForm>);
  }, [company, appNo, getValues, prefill]);

  const set = useCallback((path: string, value: unknown) => setValue(path as any, value as any, { shouldDirty: true }), [setValue]);

  // With a single bank in the master there is nothing to choose, so a new application starts with it.
  useEffect(() => {
    if (!appNo && banks?.length === 1 && !getValues("bank_name") && !getValues("bank_account")) prefill(bankFields(banks[0]));
  }, [appNo, banks, getValues, prefill]);

  const options = useCallback(
    (pick: string): PickOption[] => {
      const named = (rows: any[] | undefined, hint: (r: any) => string) => (rows ?? []).filter((r) => r.name).map((r) => ({ id: r.id, value: r.name, label: r.name, hint: hint(r) }));
      const india = (p: any) => !p.country || /^(in|ind|india)$/i.test(String(p.country).trim());
      switch (pick) {
        case "consignee":
          return [{ value: "TO ORDER", label: "TO ORDER" }, ...named(customers, (c) => c.country || "")];
        case "notify":
          return named(customers, (c) => c.country || "");
        case "product":
        case "packing_product":
          return named(products, (p) => [p.hsn_code && `HSN ${p.hsn_code}`, p.default_rate && `rate ${p.default_rate}`].filter(Boolean).join(" · "));
        case "supplier": {
          const now = supplierNames(getValues("supplier_name"));
          return named(suppliers, (s) => s.gst_no || "").map((o) => ({ ...o, chosen: now.includes(o.value) }));
        }
        case "bill_supplier":
          return named(suppliers, (s) => s.gst_no || "");
        case "other_consignees":
        case "other_notify":
          return named(customers, (c) => c.country || "");
        case "hsn":
        case "header": {
          const field = pick === "hsn" ? "hsn_codes" : "products_desc";
          const known = (products ?? []).map((p) => (pick === "hsn" ? p.hsn_code : p.product_header));
          const now = splitList(getValues(field));
          return splitList(joinList(getValues(field), ...known, ...(pick === "hsn" ? (hsnCodes ?? []).map((c) => c.name) : ["CERAMIC SANITARY WARE"]))).map((value) => ({ value, label: value, hint: pick === "hsn" ? hsnCodes?.find((c) => c.name === value)?.description || "" : "", chosen: now.includes(value) }));
        }
        case "invoice_note":
        case "packing_note": {
          const now = getValues(pick).split("\n");
          return (notes ?? []).filter((n) => n.name && n.used_on !== (pick === "invoice_note" ? "Packing list" : "Invoice")).map((n) => ({ id: n.id, value: n.name, label: n.name, chosen: String(n.name).split("\n").every((l) => now.includes(l)) }));
        }
        case "item_container":
          return getValues("containers").map((c, i) => ({ value: String(i + 1), label: `Container ${i + 1}`, hint: c.container_no || "" }));
        case "bank":
          return (banks ?? []).filter((b) => b.bank_name).map((b) => ({ id: b.id, value: b.bank_name, label: b.bank_name, hint: b.account_no ? `A/C ending ${String(b.account_no).slice(-4)}` : "" }));
        case "country":
          if (proforma && getValues("invoice_currency") === "INR") return RUPEE_COUNTRIES;
          return named(countries, (c) => c.code || "");
        case "port_loading":
          return named(ports?.filter(india), (p) => p.country || "");
        case "port_discharge":
          return named(ports?.filter((p) => !p.country || !india(p)), (p) => p.country || "");
        default:
          return FIXED[pick] ?? [];
      }
    },
    [customers, products, suppliers, countries, ports, banks, notes, hsnCodes, proforma, getValues],
  );

  const onPick = useCallback(
    (pick: string, path: string, option: PickOption): string | void => {
      if (pick === "hsn" || pick === "header" || pick === "invoice_note" || pick === "packing_note") {
        // These hold several choices. Choosing one again takes it out.
        const note = pick.endsWith("_note");
        const typed = String(getValues(path as any) ?? "");
        const now = note ? typed.split("\n").filter((l) => l.trim()) : splitList(typed);
        const lines = note ? option.value.split("\n") : [option.value];
        const next = (option.chosen ? now.filter((v) => !lines.includes(v)) : [...now, ...lines]).join(note ? "\n" : ", ");
        set(path, next);
        return next;
      }
      if (pick === "item_container") {
        set(path, Number(option.value));
        return;
      }
      if (pick === "supplier") return toggleSupplier(form, option.value, !option.chosen, suppliers);
      set(path, option.value);
      const byId = (rows?: any[]) => rows?.find((r) => r.id === option.id);
      const row = path.replace(/\.[^.]+$/, "");
      if (pick === "consignee") {
        const c = option.id ? byId(customers) : null;
        set("customer_id", c?.id ?? "");
        set("consignee_address", c?.address || "");
        set("consignee_phone", c?.phone || "");
        set("consignee_email", c?.email || "");
        set("consignee_tax_id", c?.tax_id || "");
        if (c?.country) {
          set("country_id", c.country);
          set("final_destination_text", c.country);
        }
      } else if (pick === "notify") {
        const c = byId(customers);
        set("notify_address", c?.address || "");
        set("notify_phone", c?.phone || "");
        if (c?.country && !getValues("final_destination_text")) {
          set("country_id", c.country);
          set("final_destination_text", c.country);
        }
      } else if (pick === "other_consignees" || pick === "other_notify") {
        const c = byId(customers);
        set(`${row}.customer_id`, c?.id ?? "");
        set(`${row}.address`, c?.address || "");
        set(`${row}.phone`, c?.phone || "");
      } else if (pick === "product") {
        const p = byId(products);
        if (!p) return;
        set(`${row}.product_id`, p.id);
        set(`${row}.hsn_code`, p.hsn_code || "");
        set(`${row}.dimensions`, p.dimensions || "");
        set(`${row}.brand_name`, p.brand_name || "");
        set(`${row}.image_url`, p.image_url || "");
        if (p.default_rate != null) {
          // The master keeps dollar rates. A rupee proforma converts them with the rate on the form.
          const rupees = proforma && getValues("invoice_currency") === "INR";
          const ex = Number(getValues("exchange_rate")) || 0;
          set(`${row}.usd_rate`, rupees ? p.default_rate : null);
          set(`${row}.rate`, rupees ? (ex ? Math.round(p.default_rate * ex * 100) / 100 : null) : p.default_rate);
        }
        if (p.unit) {
          set(`${row}.unit`, p.unit);
          set(`${row}.pcs_per_unit`, piecesPer(p.unit));
        }
        if (p.hsn_code) set("hsn_codes", joinList(getValues("hsn_codes"), p.hsn_code));
        if (p.product_header) set("products_desc", joinList(getValues("products_desc"), p.product_header));
        else if (!getValues("products_desc")) set("products_desc", "CERAMIC SANITARY WARE");
      } else if (pick === "unit") {
        set(`${row}.pcs_per_unit`, piecesPer(option.value));
      } else if (pick === "bill_supplier") {
        const s = byId(suppliers);
        set(`${row}.gst_no`, s?.gst_no || "");
        set(`${row}.supplier_id`, s?.id ?? "");
        if (s?.invoice_no) set(`${row}.bill_no`, s.invoice_no);
        if (s?.invoice_date) set(`${row}.bill_date`, s.invoice_date);
      } else if (pick === "bank") {
        for (const [k, v] of Object.entries(bankFields(byId(banks)))) set(k, v);
      } else if (pick === "country") {
        set("country_id", option.value);
      } else if (pick === "port_loading" && path === "port_loading_text") {
        set("port_loading_address", byId(ports)?.address || "");
      } else if (pick === "port_discharge") {
        set("port_discharge_address", byId(ports)?.address || "");
      } else if (pick === "container_quantity") {
        const size = option.value.split(/x/i)[1];
        if (size) set(`${row}.size`, size);
      }
    },
    [customers, products, suppliers, ports, banks, proforma, set, getValues],
  );

  const add = useCallback(
    (list: ListName) => {
      const rows = (getValues(list) as any[]) ?? [];
      const row: any = emptyRow[list]();
      // A new product goes in the same container as the one before it.
      if (list === "items" && rows.length) row.container_row = rows[rows.length - 1].container_row ?? null;
      set(list, [...rows, row]);
    },
    [getValues, set],
  );
  const remove = useCallback(
    (list: ListName, index: number) => {
      const next = ((getValues(list) as any[]) ?? []).filter((_, i) => i !== index);
      // Products keep their container when another one is taken out.
      if (list === "containers") getValues("items").forEach((it, i) => {
        const at = Number(it.container_row) || 0;
        if (at === index + 1 && next.length) set(`items.${i}.container_row`, null);
        else if (at > index + 1) set(`items.${i}.container_row`, at - 1);
      });
      set(list, next.length || OPTIONAL_LISTS.includes(list) ? next : [emptyRow[list]()]);
    },
    [getValues, set],
  );

  const cif = Boolean(proforma) && isCif(form.watch("export_terms"));
  const cifBefore = useRef(cif);
  useEffect(() => {
    if (cifBefore.current === cif) return;
    cifBefore.current = cif;
    if (!readOnly) switchCif(form, cif);
  }, [cif, form, readOnly]);
  form.watch(["igst_on", "igst_percent", "invoice_currency", "exchange_rate", "cif_freight", "cif_insurance", "other_charge"]);
  const missing = cif && !readOnly ? cifMissing(getValues()) : [];

  async function save(data: ApplicationForm) {
    const empty = proforma ? cifMissing(data) : [];
    if (empty.length) {
      toast.error(`CIF: enter ${empty.join(", ")} before saving. Type 0 where there is none.`);
      return false;
    }
    // Destination may be typed as "LUSAKA, ZAMBIA". Country access and rules need the country itself.
    const words = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
    const typed = data.final_destination_text.trim();
    const country = (countries ?? []).find((c) => c.name && words(typed).includes(words(String(c.name))))?.name;
    const next = { ...data, country_id: country ?? (countries ? "" : data.country_id) };
    const result = await onSubmit(next);
    if (result !== false) reset(next);
    return result;
  }

  /** Opens this sheet without the side panel and header. What is typed here is saved first, so both tabs show the same. */
  async function openFormat() {
    (document.activeElement as HTMLElement | null)?.blur?.();
    const base = proforma ? "/proforma" : "/applications";
    const address = (id: string) => `${base}/${id}?view=format${proforma ? "" : `&sheet=${tab}`}`;
    if (!form.formState.isDirty) {
      const start = new URLSearchParams(window.location.search);
      start.set("view", "format");
      const url = recordId ? address(recordId) : `${base}/new?${start}`;
      if (!openTab(url)) askToOpenTab(url);
      return;
    }
    const view = openTab(); // Before waiting, otherwise it is blocked as a pop-up.
    let result: string | boolean | void = false;
    await handleSubmit(async (data) => {
      result = await save(data);
    })();
    const id = recordId ?? (typeof result === "string" ? result : "");
    if ((result as unknown) === false || !id) view?.close();
    else if (view) view.location.href = address(id);
    else askToOpenTab(address(id));
  }

  async function open(type: SheetKind | "xlsx" | "proforma_xlsx") {
    const excel = type.endsWith("xlsx");
    // The window has to be opened before waiting, otherwise the browser treats it as a pop-up.
    const view = excel ? null : openTab();
    setBusy(excel ? "xlsx" : "pdf");
    try {
      const url = URL.createObjectURL(await fetchPreview(type, applicationPayload(getValues())));
      const release = () => setTimeout(() => URL.revokeObjectURL(url), 60_000);
      if (view) view.location.href = url;
      else if (!excel) {
        askToOpenTab(url, release); // The file is kept until the user answers.
        return;
      } else {
        const a = document.createElement("a");
        a.href = url;
        a.download = `${((proforma ? getValues("proforma_no") : getValues("invoice_no")) || appNo || "Export application").replace(/[\\/:*?"<>|]/g, "-")}.xlsx`;
        a.click();
      }
      release();
    } catch (e: any) {
      view?.close();
      toast.error(e.message ?? "The file could not be created");
    } finally {
      setBusy("");
    }
  }

  const sheet = proforma ? PROFORMA_SHEET : SHEETS.find((s) => s.key === tab);
  const currency = form.watch("invoice_currency") || "USD";
  const number = (n: number, digits = 2) => n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });

  return (
    <form
      onSubmit={(e) => {
        // Finish the cell being typed in before saving.
        (document.activeElement as HTMLElement | null)?.blur?.();
        void handleSubmit(async (data) => void (await save(data)))(e);
      }}
      className="space-y-3"
    >
      <div className={`sticky ${formatOnly ? "top-0" : "top-[96px]"} z-30 -mx-4 border-b bg-background/95 px-4 pt-2 backdrop-blur md:-mx-6 md:px-6 print:hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="font-mono text-sm font-semibold text-primary">{appNo ?? (proforma ? "New proforma" : "New application")}</span>
            {totals && (
              <>
                <span>Total <b className="tabular-nums">{number(totals.usd)} {currency}</b></span>
                {!proforma && <span>INR <b className="tabular-nums">₹ {number(totals.inr)}</b></span>}
                {!proforma && <span>{totals.packages} pcs · net {number(totals.net, 0)} kg · gross {number(totals.gross, 0)} kg</span>}
              </>
            )}
            {dirty && <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-900">Not saved yet</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            {!formatOnly && (
              <Button type="button" variant="outline" size="sm" disabled={submitting || formState.isSubmitting} title="Shows only the format, without the side panel" onClick={() => void openFormat()}>
                <ExternalLink className="mr-1 h-4 w-4" /> Open in new tab
              </Button>
            )}
            {can("documents.generate") && (
              <>
                {sheet && (
                  <Button type="button" variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => open(sheet.key)}>
                    <FileText className="mr-1 h-4 w-4" /> {busy === "pdf" ? "Opening…" : "View PDF"}
                  </Button>
                )}
                <Button type="button" variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => open(proforma ? "proforma_xlsx" : "xlsx")}>
                  <FileSpreadsheet className="mr-1 h-4 w-4" /> {busy === "xlsx" ? "Preparing…" : "Download Excel"}
                </Button>
              </>
            )}
            {!readOnly && (
              <Button type="submit" size="sm" disabled={submitting || formState.isSubmitting}>
                <Save className="mr-1 h-4 w-4" /> {submitting || formState.isSubmitting ? "Saving…" : "Save"}
              </Button>
            )}
          </div>
        </div>
        <CifReminder missing={missing} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pb-2 text-xs">
          {proforma ? <ProformaOptions form={form} disabled={readOnly} /> : <LoadNumber form={form} disabled={readOnly} />}
          {(!proforma || currency === "INR" || cif) && <DollarRate form={form} disabled={readOnly} proforma={proforma} />}
          {proforma && <CifOptions form={form} disabled={readOnly} cif={totals?.cif} />}
          {(tab === "invoice" || tab === "inr_invoice") && <ChargesOption key={`charges-${tab}`} form={form} disabled={readOnly} inr={tab === "inr_invoice"} />}
          {(tab === "invoice" || tab === "inr_invoice") && <IgstOption key={tab} form={form} disabled={readOnly} inr={tab === "inr_invoice"} />}
        </div>
        <div className="flex items-end justify-between gap-3">
          <div role="tablist" aria-label="Sheets" className={proforma ? "hidden" : "flex gap-1 overflow-x-auto"}>
            {[...SHEETS, { key: "other" as const, label: "Other Details" }].map((s) => (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={tab === s.key}
                onClick={() => setTab(s.key)}
                className={`shrink-0 rounded-t border border-b-0 px-3 py-1.5 text-xs font-medium ${tab === s.key ? "border-primary bg-primary text-primary-foreground" : "bg-muted/60 hover:bg-muted"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          {!readOnly && sheet && (
            <div className="hidden shrink-0 gap-1 pb-1 sm:flex">
              {sheet.add.map((a) => (
                <Button key={a.list} type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => add(a.list)}>
                  <Plus className="mr-1 h-3 w-3" /> {a.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>

      {sheet ? (
        <>
          {!readOnly && <ColourGuide />}
          <SheetEditor form={form} kind={sheet.key} disabled={readOnly} locked={locked} options={options} onPick={onPick} onAdd={add} onRemove={remove} onTotals={setTotals} />
        </>
      ) : (
        <>
          {!readOnly && <ColourGuide />}
          <OtherDetails form={form} disabled={readOnly} />
        </>
      )}
    </form>
  );
}

export const bankFields = (b?: any) => ({
  bank_name: b?.bank_name || "",
  bank_account: b?.account_no || "",
  bank_swift: b?.swift_code || "",
  bank_ifsc: b?.ifsc_code || "",
  bank_branch: b?.branch || "",
});

export function useMaster(name: string) {
  return useQuery({ queryKey: ["master", name], queryFn: () => api<any[]>(`/api/masters/${name}`) });
}
