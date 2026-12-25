import type { ApplicationForm } from "@/features/applications/schema";

/** Details that belong to one saved record and must not travel to a copy. */
const RECORD = ["id", "version", "financial_year", "created_at", "updated_at", "createdAt", "updatedAt", "created_by", "created_by_name", "deleted_at", "customer_snapshot", "supplier_snapshot", "bank_snapshot", "meta", "total_amount", "fx_amount", "inr_amount", "amount_in_words"];
const strip = (pi: any) => Object.fromEntries(Object.entries(pi).filter(([k]) => !RECORD.includes(k)));

export function copyOfProforma(pi: any): Partial<ApplicationForm> {
  return { ...strip(pi), proforma_no: "", proforma_date: "" };
}

/** Starts an application with the buyer, goods and terms agreed in a proforma. */
export function fromProforma(pi: any): Partial<ApplicationForm> {
  const rupees = pi.invoice_currency === "INR";
  return { ...strip(pi), proforma_id: pi.id, proforma_no: pi.proforma_no, proforma_date: pi.proforma_date, exchange_rate: rupees ? 1 : null };
}
