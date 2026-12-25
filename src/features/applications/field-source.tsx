import { useSyncExternalStore } from "react";
import { FROM_SETTINGS } from "./schema";

/**
 * Tells the user on screen where a value comes from: typed by hand, chosen from a list, or filled in by the system.
 * The marks are only page styling. The PDF and Excel files are made on the server and never have them.
 */
export type Source = "type" | "choose" | "auto";

const AUTO = new Set([
  ...Object.keys(FROM_SETTINGS),
  "invoice_no", "invoice_date", "inr_invoice_no", "inr_invoice_date", "proforma_no", "proforma_date", "exchange_rate", "amount_in_words",
  "consignee_address", "consignee_phone", "consignee_email", "consignee_tax_id", "notify_address", "notify_phone",
  "supplier_address", "supplier_gst", "factory_address", "bank_name", "bank_branch", "bank_account", "bank_swift", "bank_ifsc", "country_origin", "igst_bond_text", "vgm_contact",
]);
/** Filled in by the product, buyer or supplier chosen on the same row, or calculated. */
const AUTO_IN_ROW = /^(items\.\d+\.(packages|inr_rate|hsn_code|dimensions|brand_name|image_url)|containers\.\d+\.packages|other_(consignees|notify)\.\d+\.(address|phone)|gst_bills\.\d+\.(bill_no|bill_date|gst_no))$/;

export function sourceOf(path: string, pick?: string): Source {
  if (AUTO.has(path) || AUTO_IN_ROW.test(path)) return "auto";
  return pick ? "choose" : "type";
}

const KEY = "she-field-colours";
const listeners = new Set<() => void>();
const read = () => localStorage.getItem(KEY) !== "off";
export function useFieldColours() {
  const on = useSyncExternalStore((f) => {
    listeners.add(f);
    return () => listeners.delete(f);
  }, read, () => true);
  const set = (next: boolean) => {
    localStorage.setItem(KEY, next ? "on" : "off");
    listeners.forEach((f) => f());
  };
  return [on, set] as const;
}

const GUIDE: [Source, string][] = [
  ["type", "Red: type it yourself"],
  ["choose", "Blue: choose from the list"],
  ["auto", "Green: fills in by itself"],
];

export function ColourGuide() {
  const [on, set] = useFieldColours();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs print:hidden">
      {on && GUIDE.map(([source, text]) => (
        <span key={source} className="inline-flex items-center gap-1.5">
          <span className={`mark-${source} h-3.5 w-5 rounded-sm`} />
          {text}
        </span>
      ))}
      <label className="inline-flex cursor-pointer items-center gap-1.5">
        <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="accent-[#FF7E00]" />
        Show colours
      </label>
      {on && <span className="text-muted-foreground">Screen only. The PDF, print and Excel stay black.</span>}
    </div>
  );
}
