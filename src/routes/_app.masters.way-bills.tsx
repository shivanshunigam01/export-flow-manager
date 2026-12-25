import { createFileRoute } from "@tanstack/react-router";
import { MasterCrud } from "@/features/masters/master-crud";

export const Route = createFileRoute("/_app/masters/way-bills")({
  component: () => (
    <MasterCrud
      title="E-way Bills"
      description="An application can have several of these"
      table="way_bills"
      fields={[
        { name: "name", label: "E-way bill number", required: true },
        { name: "bill_date", label: "Date", type: "date" },
        { name: "supplier_name", label: "Supplier", type: "select", from: "suppliers" },
      ]}
      displayColumns={["name", "bill_date", "supplier_name"]}
      columnLabels={{ name: "E-way bill number", bill_date: "Date", supplier_name: "Supplier" }}
    />
  ),
});
