import type { UseFormReturn } from "react-hook-form";
import { emptyRow, partySchema, type ApplicationForm } from "./schema";

type Form = UseFormReturn<ApplicationForm>;
type Kind = "consignee" | "notify";
const LIST = { consignee: "other_consignees", notify: "other_notify" } as const;
const write = (form: Form, path: string, value: unknown) => form.setValue(path as any, value as any, { shouldDirty: true });

/** The first party has its own fields on the form. All others are kept in a list. */
function setMain(form: Form, kind: Kind, p: any) {
  write(form, `${kind}_name`, p?.name ?? "");
  write(form, `${kind}_address`, p?.address || "");
  write(form, `${kind}_phone`, p?.phone || "");
  if (kind === "consignee") {
    write(form, "customer_id", p?.customer_id || p?.id || "");
    write(form, "consignee_email", p?.email || "");
    write(form, "consignee_tax_id", p?.tax_id || "");
  }
  if (p?.country && (kind === "consignee" || !form.getValues("final_destination_text"))) {
    write(form, "country_id", p.country);
    write(form, "final_destination_text", p.country);
  }
}

export function toggleParty(form: Form, kind: Kind, name: string, on: boolean, customers: any[] = []) {
  const others = form.getValues(LIST[kind]).filter((p) => p.name?.trim());
  const main = form.getValues(`${kind}_name`);
  const c = customers.find((x) => x.name === name);
  if (on) {
    const party = c ? { ...c, customer_id: c.id } : { name };
    if (!main.trim()) setMain(form, kind, party);
    else write(form, LIST[kind], [...others, partySchema.parse({ name, address: c?.address || "", phone: c?.phone || "", customer_id: c?.id || "" })]);
  } else if (main === name) {
    // The next one takes the first place.
    const next = others[0];
    setMain(form, kind, next ? { ...customers.find((x) => x.id === next.customer_id), ...next } : null);
    write(form, LIST[kind], others.slice(1));
  } else write(form, LIST[kind], others.filter((p) => p.name !== name));
}

/** Several manufacturers share one cell on the annexure. */
const BETWEEN = " / ";
export const supplierNames = (text?: string) => (text ?? "").split(BETWEEN).map((s) => s.trim()).filter(Boolean);

export function toggleSupplier(form: Form, name: string, on: boolean, suppliers: any[] = []) {
  const before = supplierNames(form.getValues("supplier_name"));
  const names = on ? [...new Set([...before, name])] : before.filter((n) => n !== name);
  write(form, "supplier_name", names.join(BETWEEN));
  if (names[0] !== before[0]) {
    // The annexure has room for one factory address, so the first manufacturer's is used.
    const s = suppliers.find((x) => x.name === names[0]);
    write(form, "supplier_id", s?.id ?? "");
    write(form, "supplier_address", s?.address || "");
    write(form, "supplier_gst", s?.gst_no || "");
    write(form, "factory_address", s?.factory_address || s?.address || "");
  }
  return names.join(BETWEEN);
}

export function toggleBill(form: Form, supplier: any, on: boolean) {
  const bills = form.getValues("gst_bills").filter((b) => b.bill_no?.trim() || b.company_name?.trim() || b.gst_no?.trim());
  const next = on
    ? [...bills, { ...emptyRow.gst_bills(), supplier_id: supplier.id, company_name: supplier.name, gst_no: supplier.gst_no || "", bill_no: supplier.invoice_no || "", bill_date: supplier.invoice_date || "" }]
    : bills.filter((b) => b.supplier_id !== supplier.id);
  write(form, "gst_bills", next.length ? next : [emptyRow.gst_bills()]);
}
