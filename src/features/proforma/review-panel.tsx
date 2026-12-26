import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Check, MessageSquare, PencilLine } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/features/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const STATUS: Record<string, { label: string; tone: string }> = {
  WAITING: { label: "Waiting for review", tone: "bg-muted text-muted-foreground" },
  CHANGES: { label: "Changes needed", tone: "bg-destructive/10 text-destructive" },
  CORRECTED: { label: "Corrected, check again", tone: "bg-primary/10 text-primary" },
  APPROVED: { label: "Approved", tone: "bg-success/10 text-success" },
};
const ACTION: Record<string, string> = { changes: "asked for changes", approve: "approved it", corrected: "corrected it", comment: "commented" };

export function ReviewBadge({ status }: { status?: string }) {
  const s = STATUS[status ?? ""];
  return s ? <span className={`whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-semibold ${s.tone}`}>{s.label}</span> : <span>—</span>;
}

type Review = { status: string; comments: { id: string; action: string; comment: string; by_name: string; admin: boolean; at: string }[] };
type Action = "changes" | "approve" | "corrected" | "comment";

/** The admin's comments on a proforma and the maker's answers. Only these two see it. */
export function ReviewPanel({ id, unsaved }: { id: string; unsaved: boolean }) {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, error } = useQuery({ queryKey: ["proforma-reviews", id], queryFn: () => api<Review>(`/api/proformas/${id}/reviews`), refetchInterval: 30000 });

  async function send(action: Action) {
    if (action === "corrected" && unsaved) return void toast.error("Save your changes first");
    if (!text.trim() && (action === "changes" || action === "comment")) return void toast.error("Write the comment first");
    setBusy(true);
    try {
      qc.setQueryData(["proforma-reviews", id], await api<Review>(`/api/proformas/${id}/reviews`, { method: "POST", json: { action, comment: text } }));
      setText("");
      toast.success(action === "approve" ? "Approved" : isAdmin ? "Sent to the user" : "Sent to the admin");
      void qc.invalidateQueries({ queryKey: ["proformas"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (e: any) {
      toast.error(e.message ?? "The comment could not be sent");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <div className="gov-panel p-3 text-sm text-destructive">The review could not be loaded. {(error as Error).message}</div>;
  if (!data) return null;
  return (
    <section aria-label="Review" className="gov-panel">
      <div className="gov-panel-header">
        <span>Review</span>
        <ReviewBadge status={data.status} />
      </div>
      <div className="space-y-3 p-3">
        {data.comments.length > 0 && (
          <ul className="max-h-64 space-y-2 overflow-y-auto">
            {data.comments.map((c) => (
              <li key={c.id} className={`rounded border-l-[3px] px-3 py-2 text-sm ${c.admin ? "border-primary bg-primary/5" : "border-border bg-muted/50"}`}>
                <div className="text-xs text-muted-foreground">
                  <b className="text-foreground">{c.by_name}</b> {ACTION[c.action] ?? "commented"} · {format(new Date(c.at), "dd MMM yyyy, h:mm a")}
                </div>
                {c.comment && <p className="mt-0.5 whitespace-pre-line">{c.comment}</p>}
              </li>
            ))}
          </ul>
        )}
        <Textarea aria-label="Comment" rows={2} maxLength={4000} placeholder={isAdmin ? "What has to change in this proforma?" : "Answer the admin"} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin ? (
            <>
              <Button size="sm" disabled={busy} onClick={() => void send("changes")}><PencilLine className="mr-1 h-4 w-4" /> Ask for changes</Button>
              <Button size="sm" variant="outline" disabled={busy || data.status === "APPROVED"} onClick={() => void send("approve")}><Check className="mr-1 h-4 w-4" /> Approve</Button>
            </>
          ) : (
            data.status === "CHANGES" && <Button size="sm" disabled={busy} onClick={() => void send("corrected")}><Check className="mr-1 h-4 w-4" /> I have corrected it</Button>
          )}
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void send("comment")}><MessageSquare className="mr-1 h-4 w-4" /> {isAdmin || data.status === "CHANGES" ? "Only comment" : "Send comment"}</Button>
          <span className="text-xs text-muted-foreground">Seen only by the admin and the person who made this proforma.</span>
        </div>
      </div>
    </section>
  );
}
