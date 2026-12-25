import { createFileRoute } from "@tanstack/react-router";
import { MasterCrud } from "@/features/masters/master-crud";

export const Route = createFileRoute("/_app/masters/loads")({
  component: () => (
    <MasterCrud
      title="Load Numbers"
      description="Choose one of these on an application, or click it in the side panel to see its applications"
      table="loads"
      fields={[
        { name: "name", label: "Load number", required: true },
        { name: "load_date", label: "Date", type: "date" },
        { name: "notes", label: "Notes", type: "textarea" },
      ]}
      displayColumns={["name", "load_date", "notes"]}
      columnLabels={{ name: "Load number", load_date: "Date", notes: "Notes" }}
    />
  ),
});
