import { createFileRoute } from "@tanstack/react-router";
import { MasterCrud } from "@/features/masters/master-crud";

export const Route = createFileRoute("/_app/masters/hsn-codes")({
  component: () => (
    <MasterCrud
      title="HSN Codes"
      description="Add the codes here, then choose one or more of them on each product"
      table="hsn_codes"
      fields={[
        { name: "name", label: "HSN code", required: true },
        { name: "description", label: "Products it is for", type: "textarea" },
      ]}
      displayColumns={["name", "description"]}
      columnLabels={{ name: "HSN code", description: "Products it is for" }}
    />
  ),
});
