import { createFileRoute } from "@tanstack/react-router";
import { MasterCrud } from "@/features/masters/master-crud";

export const Route = createFileRoute("/_app/masters/products")({
  component: () => (
    <MasterCrud
      title="Products"
      description="Exportable goods with HSN codes"
      table="products"
      fields={[
        { name: "name", label: "Product Name", required: true },
        { name: "hsn_code", label: "HSN Codes", type: "tags", from: "hsn_codes" },
        { name: "product_header", label: "Product Headers", type: "tags" },
        { name: "unit", label: "Unit (1 SET = 2 pieces)", type: "select", options: ["SET", "PCS", "SQM", "BOX"] },
        { name: "default_rate", label: "Default Rate (USD)", type: "number" },
        { name: "brand_name", label: "Brand name" },
        { name: "image_url", label: "Product Image", type: "image" },
        { name: "description", label: "Description", type: "textarea" },
      ]}
      displayColumns={["image_url", "name", "brand_name", "hsn_code", "product_header", "unit", "default_rate"]}
      columnLabels={{ image_url: "Image", name: "Product", brand_name: "Brand", hsn_code: "HSN", product_header: "Product header", unit: "Unit", default_rate: "Rate" }}
    />
  ),
});
