import { createFileRoute } from "@tanstack/react-router";
import { MasterCrud } from "@/features/masters/master-crud";

export const Route = createFileRoute("/_app/masters/sample-notes")({
  component: () => (
    <MasterCrud
      title="Sample Notes"
      description="Ready-made notes. Click the note area on an invoice or packing list to choose from them"
      table="sample_notes"
      fields={[
        { name: "name", label: "Note", type: "textarea", required: true },
        { name: "used_on", label: "Used on", type: "select", options: ["Both", "Invoice", "Packing list"] },
      ]}
      displayColumns={["name", "used_on"]}
      columnLabels={{ name: "Note", used_on: "Used on" }}
    />
  ),
});
