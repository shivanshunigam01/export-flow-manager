import { z } from "zod";

export const containerSchema = z.object({
  container_no: z.string().default(""),
  line_seal_no: z.string().default(""),
  electronic_seal_no: z.string().default(""),
  line_seal_photo_url: z.string().optional().default(""),
  electronic_seal_photo_url: z.string().optional().default(""),
  size: z.string().default("40 FT"),
  quantity: z.string().default("1x40 FT"),
  packages: z.coerce.number().optional().nullable(),
  net_weight: z.coerce.number().optional().nullable(),
  gross_weight: z.coerce.number().optional().nullable(),
  tare_weight: z.coerce.number().optional().nullable(),
  csc_max_weight: z.coerce.number().optional().nullable(),
  vgm_weight: z.coerce.number().optional().nullable(),
  vgm_method: z.string().default("method-2"),
  container_type: z.string().default("NORMAL"),
});

export const itemSchema = z.object({
  product_id: z.string().optional().default(""),
  packages: z.coerce.number().optional().nullable(),
  description: z.string().default(""),
  dimensions: z.string().default(""),
  hsn_code: z.string().default(""),
  quantity: z.coerce.number().optional().nullable(),
  unit: z.string().default("SET"),
  pcs_per_unit: z.coerce.number().optional().nullable(),
  inr_rate: z.coerce.number().optional().nullable(),
  pi_note: z.string().optional().default(""),
  /** Which container the product goes in, counted from 1. */
  container_row: z.coerce.number().optional().nullable(),
  /** Dollar rate a rupee proforma rate was worked out from. */
  usd_rate: z.coerce.number().optional().nullable(),
  rate: z.coerce.number().optional().nullable(),
  amount: z.coerce.number().optional().nullable(),
  net_weight: z.coerce.number().optional().nullable(),
  gross_weight: z.coerce.number().optional().nullable(),
  brand_name: z.string().optional().default(""),
  image_url: z.string().optional().default(""),
});

export const packingLineSchema = z.object({
  serial_no: z.string().default(""),
  description: z.string().default(""),
  pcs: z.coerce.number().optional().nullable(),
  per_pcs_net: z.coerce.number().optional().nullable(),
  per_pcs_gross: z.coerce.number().optional().nullable(),
  net_weight: z.coerce.number().optional().nullable(),
  gross_weight: z.coerce.number().optional().nullable(),
});

export const gstBillSchema = z.object({
  bill_no: z.string().default(""),
  bill_date: z.string().default(""),
  company_name: z.string().default(""),
  gst_no: z.string().default(""),
  supplier_id: z.string().optional().default(""),
});

export const partySchema = z.object({
  name: z.string().default(""),
  address: z.string().default(""),
  phone: z.string().default(""),
  customer_id: z.string().optional().default(""),
});

export const applicationSchema = z.object({
  exporter_name: z.string().default(""),
  exporter_address: z.string().default(""),
  iec_no: z.string().default(""),
  gst_no: z.string().default(""),
  bin_no: z.string().default(""),
  aeo_no: z.string().default(""),
  state_of_origin: z.string().default(""),
  lut_no: z.string().default(""),
  invoice_no: z.string().default(""),
  invoice_date: z.string().default(""),
  invoice_currency: z.string().default("USD"),
  exchange_rate: z.coerce.number().optional().nullable(),
  /** The USD invoice and the INR invoice each have their own IGST choice. */
  igst_on: z.boolean().default(false),
  igst_percent: z.coerce.number().nullable().default(18),
  inr_igst_on: z.boolean().default(false),
  inr_igst_percent: z.coerce.number().nullable().default(18),
  fx_amount: z.coerce.number().optional().nullable(),
  inr_amount: z.coerce.number().optional().nullable(),
  inr_invoice_no: z.string().default(""),
  inr_invoice_date: z.string().default(""),
  payment_received: z.boolean().optional().default(false),
  vgm_date: z.string().default(""),
  price_increase: z.coerce.number().default(0),
  freight: z.coerce.number().default(0),
  /** Empty until it is entered. 0 says there is none. */
  cif_insurance: z.coerce.number().nullable().default(0),
  cif_freight: z.coerce.number().nullable().default(0),
  gateway_port: z.string().default(""),
  inr_payment_terms: z.string().default(""),
  igst_bond_text: z.string().default(""),
  location_code: z.string().default(""),
  transit_note: z.string().default(""),
  consignee_name: z.string().default(""),
  consignee_address: z.string().default(""),
  consignee_phone: z.string().default(""),
  consignee_email: z.string().default(""),
  consignee_tax_id: z.string().default(""),
  customer_id: z.string().default(""),
  notify_party: z.string().default(""),
  notify_name: z.string().default(""),
  notify_address: z.string().default(""),
  notify_phone: z.string().default(""),
  second_notify: z.string().default(""),
  third_party: z.string().default(""),
  other_consignees: z.array(partySchema).default([]),
  other_notify: z.array(partySchema).default([]),
  load_no: z.string().default(""),
  invoice_note: z.string().default(""),
  packing_note: z.string().default(""),
  way_bills: z.array(z.string()).default([]),
  proforma_id: z.string().default(""),
  show_bank: z.boolean().default(true),
  brand_logo_url: z.string().default(""),
  supplier_id: z.string().default(""),
  supplier_name: z.string().default(""),
  supplier_address: z.string().default(""),
  supplier_gst: z.string().default(""),
  factory_address: z.string().default(""),
  port_loading_text: z.string().default(""),
  port_loading_address: z.string().default(""),
  port_discharge_text: z.string().default(""),
  port_discharge_address: z.string().default(""),
  country_origin: z.string().default("INDIA"),
  final_destination_text: z.string().default(""),
  country_id: z.string().default(""),
  payment_terms: z.string().default("100% AGAINST BL"),
  export_terms: z.string().default("FOB"),
  hsn_codes: z.string().default(""),
  products_desc: z.string().default(""),
  lc_no: z.string().default(""),
  lc_issue_date: z.string().default(""),
  lc_expiry_date: z.string().default(""),
  proforma_no: z.string().default(""),
  proforma_date: z.string().default(""),
  latest_shipment_date: z.string().default(""),
  shipping_line: z.string().default(""),
  vessel_name: z.string().default(""),
  voyage_number: z.string().default(""),
  booking_number: z.string().default(""),
  bl_number: z.string().default(""),
  etd: z.string().default(""),
  eta: z.string().default(""),
  bank_name: z.string().default(""),
  bank_account: z.string().default(""),
  bank_swift: z.string().default(""),
  bank_ifsc: z.string().default(""),
  bank_branch: z.string().default(""),
  loading_charge: z.coerce.number().nullable().default(0),
  other_charge: z.coerce.number().nullable().default(0),
  charges_on: z.boolean().default(false),
  inr_loading_charge: z.coerce.number().nullable().default(0),
  inr_other_charge: z.coerce.number().nullable().default(0),
  inr_charges_on: z.boolean().default(false),
  amount_in_words: z.string().default(""),
  declaration: z.string().default(""),
  permission_no: z.string().default(""),
  commissionerate: z.string().default(""),
  branch_code: z.string().default(""),
  vgm_official: z.string().default(""),
  vgm_contact: z.string().default(""),
  shipper_address: z.string().default(""),
  examination_date: z.string().default(""),
  examining_officer: z.string().default(""),
  containers: z.array(containerSchema).default([]),
  items: z.array(itemSchema).default([]),
  packing_lines: z.array(packingLineSchema).default([]),
  gst_bills: z.array(gstBillSchema).default([]),
});

/** Where each company detail in Settings goes on a new application. */
export const FROM_SETTINGS = {
  exporter_name: "companyName",
  exporter_address: "exporterAddress",
  iec_no: "iec",
  gst_no: "gstin",
  bin_no: "bin",
  aeo_no: "aeo",
  lut_no: "lutNo",
  state_of_origin: "stateOfOrigin",
  declaration: "declaration",
  commissionerate: "commissionerate",
  branch_code: "branchCode",
  examining_officer: "examiningOfficer",
  permission_no: "permissionNo",
  vgm_official: "vgmOfficial",
  shipper_address: "letterheadAddress",
} as const;

export type ApplicationForm = z.infer<typeof applicationSchema>;

export const emptyRow = {
  items: () => ({ product_id: "", description: "", dimensions: "", hsn_code: "", quantity: null, unit: "SET", pcs_per_unit: 2, rate: null, inr_rate: null, amount: null, packages: null, net_weight: null, gross_weight: null, brand_name: "", image_url: "", pi_note: "", container_row: 1 as number | null }),
  containers: () => containerSchema.parse({}),
  packing_lines: () => packingLineSchema.parse({ pcs: null, per_pcs_net: null, per_pcs_gross: null, net_weight: null, gross_weight: null }),
  gst_bills: () => gstBillSchema.parse({}),
  other_consignees: () => partySchema.parse({}),
  other_notify: () => partySchema.parse({}),
};

/** One set is two pieces. Unknown units say nothing about pieces. */
export const piecesPer = (unit: string) => (/^sets?$/i.test(unit.trim()) ? 2 : /^(pcs?|pieces?|nos?|box(es)?|ctns?|cartons?)\.?$/i.test(unit.trim()) ? 1 : null);

/** Values kept together in one text, such as "69101000, 69109000". */
export const splitList = (text?: string | null) => (text ?? "").split(",").map((s) => s.trim()).filter(Boolean);
export const joinList = (...texts: (string | null | undefined)[]) => [...new Set(texts.flatMap(splitList))].join(", ");

export function emptyApplication(): ApplicationForm {
  return {
    ...applicationSchema.parse({}),
    items: [emptyRow.items()],
    containers: [emptyRow.containers()],
    packing_lines: [emptyRow.packing_lines()],
    gst_bills: [emptyRow.gst_bills()],
  };
}

/** Saved applications may miss newer fields or have empty lists. Every sheet needs at least one row to type into. */
export function formValues(saved?: Partial<ApplicationForm>): ApplicationForm {
  const empty = emptyApplication();
  const out: any = { ...empty };
  for (const [key, value] of Object.entries(saved ?? {})) if (value != null) out[key] = value;
  // Saved before each invoice had its own charges: one amount stood on both.
  if (saved?.charges_on == null) out.charges_on = Boolean(Number(out.loading_charge) || Number(out.other_charge));
  if (saved?.inr_charges_on == null) Object.assign(out, { inr_charges_on: out.charges_on, inr_loading_charge: out.loading_charge, inr_other_charge: out.other_charge });
  for (const list of ["items", "containers", "packing_lines", "gst_bills"] as const) if (!out[list]?.length) out[list] = empty[list];
  return out;
}

/** The server works out every total, so only the typed values are sent. */
export function applicationPayload(form: ApplicationForm, extra: Record<string, unknown> = {}) {
  const vgm_date = form.vgm_date || form.examination_date || "";
  return {
    ...form,
    vgm_date,
    examination_date: vgm_date,
    meta: {
      bank_name: form.bank_name,
      bank_account: form.bank_account,
      bank_swift: form.bank_swift,
      bank_ifsc: form.bank_ifsc,
    },
    ...extra,
  };
}

/** Rows that were opened but never filled in are not saved. */
export function savePayload(form: ApplicationForm, extra: Record<string, unknown> = {}) {
  return {
    ...applicationPayload(form, extra),
    packing_lines: form.packing_lines.filter((p) => p.description?.trim() || Number(p.pcs)),
    other_consignees: form.other_consignees.filter((p) => p.name?.trim()),
    other_notify: form.other_notify.filter((p) => p.name?.trim()),
    gst_bills: form.gst_bills.filter((b) => b.bill_no?.trim() || b.company_name?.trim() || b.gst_no?.trim()),
  };
}
