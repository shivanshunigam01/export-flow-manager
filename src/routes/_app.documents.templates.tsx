import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/documents/templates")({
  component: () => (
    <div className="space-y-4">
      <h1 className="text-xl font-serif font-bold">Document Templates</h1>
      <p className="text-xs text-muted-foreground">These sheets follow the company Excel file. Fill them in from any application, then view the PDF or download the Excel file with its formulas.</p>
      <div className="gov-panel p-6 text-sm space-y-2">
        <div>USD Invoice</div>
        <div>INR Invoice</div>
        <div>Proforma Invoice in USD or INR, made on the Proforma page</div>
        <div>Packing List, with the weight per piece table</div>
        <div>Annexure</div>
        <div>VGM, one for each container</div>
      </div>
    </div>
  ),
});
