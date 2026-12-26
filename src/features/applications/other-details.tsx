import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fileUrl, uploadImage } from "@/lib/api";
import { sourceOf, useFieldColours, type Source } from "./field-source";
import { MultiSelect } from "@/components/multi-select";
import { bankFields, useMaster } from "./application-form";
import { supplierNames, toggleBill, toggleParty, toggleSupplier } from "./parties";
import { SealCropDialog } from "./seal-crop-dialog";
import { takeSealPhoto } from "./seal-photo";
import type { ApplicationForm } from "./schema";

/** Details the application keeps that are not printed on any of the sheets. */
export function OtherDetails({ form, disabled }: { form: UseFormReturn<ApplicationForm>; disabled?: boolean }) {
  const { register, watch, setValue } = form;
  const values = watch();
  const { data: banks } = useMaster("banks");
  const { data: lines } = useMaster("shipping_lines");
  const { data: customers } = useMaster("customers");
  const { data: suppliers } = useMaster("suppliers");
  const { data: wayBills } = useMaster("way_bills");
  const buyers = (customers ?? []).filter((c) => c.name).map((c) => ({ value: c.name, label: c.name, hint: [c.country, c.address].filter(Boolean).join(" · ") }));
  const consignees = [{ name: values.consignee_name, address: values.consignee_address, phone: values.consignee_phone }, ...values.other_consignees].filter((p) => p.name?.trim());
  const notifies = [{ name: values.notify_name, address: values.notify_address, phone: values.notify_phone }, ...values.other_notify].filter((p) => p.name?.trim());
  const chips = (names: string[]) => names.map((n) => ({ value: n, label: n }));
  const billHint = (s: any) => [s.invoice_no && `Invoice ${s.invoice_no}`, s.invoice_date && s.invoice_date.split("-").reverse().join("."), s.gst_no].filter(Boolean).join(" · ") || "No invoice number in the supplier master";
  const nepal = /nepal|bhutan/i.test(`${values.final_destination_text} ${values.country_id}`);
  const set = (path: string, value: unknown) => setValue(path as any, value as any, { shouldDirty: true });

  async function seal(i: number, kind: "line" | "electronic", file?: File, crop?: File) {
    if (!file || !crop) return;
    await takeSealPhoto(file, crop, form.getValues(`containers.${i}.${kind}_seal_no`) || "", (n) => set(`containers.${i}.${kind}_seal_no`, n), (url) => set(`containers.${i}.${kind}_seal_photo_url`, url));
  }
  async function upload(path: string, folder: string, file?: File) {
    if (!file) return;
    try {
      set(path, await uploadImage(file, folder));
    } catch (e: any) {
      toast.error(e.message ?? "The photo could not be uploaded");
    }
  }
  function pickBank(id: string) {
    const b = (banks ?? []).find((x) => x.id === id);
    if (b) for (const [k, v] of Object.entries(bankFields(b))) set(k, v);
  }

  return (
    <fieldset disabled={disabled} className="space-y-4">
      <Section title="Consignees and notify parties">
        <div className="grid gap-4 md:grid-cols-2">
          <Labelled label="Consignees">
            <MultiSelect label="Choose consignees" disabled={disabled} options={[{ value: "TO ORDER", label: "TO ORDER" }, ...buyers]} chosen={chips(consignees.map((p) => p.name))} onToggle={(n, on) => toggleParty(form, "consignee", n, on, customers)} onCreate={(n) => toggleParty(form, "consignee", n, true, customers)} />
            <Preview title="Consignee, as printed" parties={consignees} />
          </Labelled>
          <Labelled label="Notify parties">
            <MultiSelect label="Choose notify parties" disabled={disabled} options={buyers} chosen={chips(notifies.map((p) => p.name))} onToggle={(n, on) => toggleParty(form, "notify", n, on, customers)} onCreate={(n) => toggleParty(form, "notify", n, true, customers)} />
            <Preview title="Notify buyer, as printed" parties={notifies} />
          </Labelled>
        </div>
      </Section>

      <Section title="Suppliers and bills">
        <div className="grid gap-4 md:grid-cols-3">
          <Labelled label="Suppliers" hint="All names are printed on the annexure, with the first one's factory address.">
            <MultiSelect label="Choose suppliers" disabled={disabled} options={(suppliers ?? []).filter((s) => s.name).map((s) => ({ value: s.name, label: s.name, hint: s.gst_no }))} chosen={chips(supplierNames(values.supplier_name))} onToggle={(n, on) => toggleSupplier(form, n, on, suppliers)} />
          </Labelled>
          <Labelled label="GST bills" hint="Number, date and GST come from the supplier master and are printed on the annexure.">
            <MultiSelect
              label="Choose GST bills"
              disabled={disabled}
              options={(suppliers ?? []).map((s) => ({ value: s.id, label: s.name, hint: billHint(s) }))}
              chosen={values.gst_bills.filter((b) => b.supplier_id).map((b) => ({ value: b.supplier_id!, label: [b.company_name, b.bill_no].filter(Boolean).join(" · ") }))}
              onToggle={(id, on) => toggleBill(form, suppliers?.find((s) => s.id === id) ?? { id }, on)}
            />
          </Labelled>
          <Labelled label="E-way bills" hint="Kept with the application. The annexure format has no place for them.">
            <MultiSelect
              label="Choose e-way bills"
              disabled={disabled}
              options={(wayBills ?? []).map((w) => ({ value: w.name, label: w.name, hint: [w.supplier_name, w.bill_date?.split("-").reverse().join(".")].filter(Boolean).join(" · ") }))}
              chosen={chips(values.way_bills)}
              onToggle={(n, on) => set("way_bills", on ? [...values.way_bills, n] : values.way_bills.filter((w) => w !== n))}
              onCreate={(n) => set("way_bills", [...values.way_bills, n])}
              empty="No e-way bills yet. Type a number to add one."
            />
          </Labelled>
        </div>
      </Section>

      <Section title="Photos">
        <p className="text-xs text-muted-foreground">Crop each seal photo to the number so it can be read clearly. Check the filled-in number against the photo. Seal photos are needed before the packing list can be issued.</p>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {values.items.map((it, i) => (
            <Photo key={`i${i}`} label={it.description || `Product ${i + 1}`} url={it.image_url} onFile={(f) => upload(`items.${i}.image_url`, "products", f)} />
          ))}
          {values.containers.flatMap((c, i) => [
            <Photo key={`l${i}`} label={`Line seal ${c.line_seal_no || i + 1}`} url={c.line_seal_photo_url} onFile={(f, crop) => seal(i, "line", f, crop)} busyText="Reading the number…" cropSeal />,
            <Photo key={`e${i}`} label={`Electronic seal ${c.electronic_seal_no || i + 1}`} url={c.electronic_seal_photo_url} onFile={(f, crop) => seal(i, "electronic", f, crop)} busyText="Reading the number…" cropSeal />,
          ])}
        </div>
      </Section>

      <Section title="Product details">
        {values.items.map((it, i) => (
          <div key={i} className="grid gap-3 md:grid-cols-4">
            <div className="self-end pb-2 text-sm">{it.description || `Product ${i + 1}`}</div>
            <Field label="Brand" {...register(`items.${i}.brand_name`)} />
            <Field label="Dimensions" {...register(`items.${i}.dimensions`)} />
            <Field label="HSN code" {...register(`items.${i}.hsn_code`)} />
          </div>
        ))}
        <p className="text-xs text-muted-foreground">Brand and dimensions are added after the description on the sheets.</p>
      </Section>

      <Section title="Proforma and letter of credit">
        <Grid>
          <Field label="Proforma No" {...register("proforma_no")} />
          <Field label="Proforma Date" {...register("proforma_date")} />
          <Field label="LC No" {...register("lc_no")} />
          <Field label="LC Issue Date" {...register("lc_issue_date")} />
          <Field label="LC Expiry Date" {...register("lc_expiry_date")} />
          <Field label="Latest Shipment" {...register("latest_shipment_date")} />
          {nepal && <Field label="Transit note (Nepal/Bhutan)" {...register("transit_note")} />}
        </Grid>
      </Section>

      <Section title="Bank">
        <Select label="Choose from Banks master" value="" onChange={pickBank} options={(banks ?? []).map((b) => ({ value: b.id, label: b.bank_name }))} />
        <Grid>
          <Field label="Bank Name" {...register("bank_name")} />
          <Field label="Branch" {...register("bank_branch")} />
          <Field label="A/C No" {...register("bank_account")} />
          <Field label="SWIFT" {...register("bank_swift")} />
          <Field label="IFSC" {...register("bank_ifsc")} />
        </Grid>
      </Section>

      <Section title="Shipping">
        <Grid>
          <Select label="Shipping Line" value={values.shipping_line} onChange={(v) => set("shipping_line", v)} options={(lines ?? []).map((p) => ({ value: p.name, label: p.name }))} />
          <Field label="Vessel" {...register("vessel_name")} />
          <Field label="Voyage" {...register("voyage_number")} />
          <Field label="Booking No" {...register("booking_number")} />
          <Field label="B/L No" {...register("bl_number")} />
          <Field label="ETD" {...register("etd")} />
          <Field label="ETA" {...register("eta")} />
        </Grid>
      </Section>

      <Section title="Buyer and manufacturer contacts">
        <p className="text-xs text-muted-foreground">Phone, email and tax ID are printed under the address on the sheets when filled in.</p>
        <Grid>
          <Field label="Consignee phone" {...register("consignee_phone")} />
          <Field label="Consignee email" {...register("consignee_email")} />
          <Field label="Consignee tax ID" {...register("consignee_tax_id")} />
          <Field label="Notify phone" {...register("notify_phone")} />
          <Field label="Second notify party" {...register("second_notify")} />
          <Field label="Manufacturer GST" {...register("supplier_gst")} />
        </Grid>
        <TextField label="Extra notify details" {...register("notify_party")} />
        <TextField label="Manufacturer address" {...register("supplier_address")} />
      </Section>
    </fieldset>
  );
}

function Labelled({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="gov-label"><Marked source="choose">{label}</Marked></div>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
function Preview({ title, parties }: { title: string; parties: { name: string; address?: string; phone?: string }[] }) {
  if (!parties.length) return null;
  return (
    <div className="rounded border bg-muted/30 p-3 text-xs">
      <div className="mb-1 font-medium text-muted-foreground">{title}</div>
      {parties.map((p, i) => (
        <div key={i} className="mt-1 first:mt-0">
          <div className="font-medium">{p.name}</div>
          <div className="whitespace-pre-line">{[p.address, p.phone && `TEL: ${p.phone}`].filter(Boolean).join("\n")}</div>
        </div>
      ))}
    </div>
  );
}
function Photo({ label, url, onFile, busyText = "Uploading…", cropSeal }: { label: string; url?: string; onFile: (f?: File, crop?: File) => Promise<unknown>; busyText?: string; cropSeal?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState("");
  const [pending, setPending] = useState<File | null>(null);

  async function send(file?: File, crop?: File) {
    setBusy(true);
    await onFile(file, crop);
    setBusy(false);
  }

  return (
    <>
      <label className="flex cursor-pointer items-center gap-3 rounded border p-2 hover:bg-muted/40">
        {url && url !== missing ? <img src={fileUrl(url)} alt="" onError={() => setMissing(url)} className="h-14 w-14 rounded border object-cover" /> : <span className="grid h-14 w-14 place-items-center rounded border border-dashed text-[10px] text-muted-foreground">No photo</span>}
        <span className="min-w-0 text-xs">
          <span className="block truncate font-medium">{label}</span>
          <span className="text-primary">{busy ? busyText : url ? "Change photo" : cropSeal ? "Upload, crop & read" : "Upload JPG or PNG"}</span>
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (cropSeal) setPending(file);
            else void send(file);
          }}
        />
      </label>
      {cropSeal && (
        <SealCropDialog
          file={pending}
          open={Boolean(pending)}
          label={label}
          onCancel={() => setPending(null)}
          onCropped={async (file, crop) => {
            setPending(null);
            await send(file, crop);
          }}
        />
      )}
    </>
  );
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="gov-panel">
      <div className="gov-panel-header"><span>{title}</span></div>
      <div className="space-y-3 p-4">{children}</div>
    </section>
  );
}
const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid gap-3 md:grid-cols-3">{children}</div>;
/** A small colour mark in front of a label, with the same meaning as on the sheets. */
function Marked({ source, children }: { source: Source; children: React.ReactNode }) {
  const [on] = useFieldColours();
  return <span className="inline-flex items-center gap-1.5">{on && <span className={`mark-${source} h-3 w-3 rounded-sm`} />}{children}</span>;
}
const Field = ({ label, ...rest }: any) => (
  <label className="block">
    <Label asChild className="gov-label"><span><Marked source={sourceOf(rest.name)}>{label}</Marked></span></Label>
    <Input className="mt-1 h-9" {...rest} />
  </label>
);
const TextField = ({ label, ...rest }: any) => (
  <label className="block">
    <Label asChild className="gov-label"><span><Marked source={sourceOf(rest.name)}>{label}</Marked></span></Label>
    <Textarea rows={2} className="mt-1" {...rest} />
  </label>
);
function Select({ label, value, onChange, options }: { label: string; value?: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="block">
      <Label asChild className="gov-label"><span><Marked source="choose">{label}</Marked></span></Label>
      <select className="mt-1 h-9 w-full rounded border border-input bg-background px-2 text-sm" value={value || ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select…</option>
        {value && !options.some((o) => o.value === value) && <option value={value}>{value}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
