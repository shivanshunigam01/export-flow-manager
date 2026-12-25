import { createFileRoute } from "@tanstack/react-router";
import { MasterCrud } from "@/features/masters/master-crud";

export const Route = createFileRoute("/_app/masters/suppliers")({
  component: () => (
    <MasterCrud
      title="Suppliers"
      description="Manufacturers and factory details used on Annexure"
      table="suppliers"
      fields={[
        { name: "name", label: "Supplier Name", required: true },
        { name: "gst_no", label: "GSTIN" },
        { name: "invoice_no", label: "Invoice Number" },
        { name: "invoice_date", label: "Date", type: "date" },
        { name: "address", label: "Address", type: "textarea" },
        { name: "factory_address", label: "Factory Address", type: "textarea" },
      ]}
      displayColumns={["name", "gst_no", "invoice_no", "invoice_date"]}
      columnLabels={{ name: "Name", gst_no: "GSTIN", invoice_no: "Invoice Number", invoice_date: "Date" }}
    />
  ),
});
