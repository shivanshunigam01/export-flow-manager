import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Container, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/features/auth/auth-context";
import { useMaster } from "@/features/applications/application-form";
import { useAddLoad } from "@/features/applications/form-options";

/** Load numbers in the side panel: add one, or click one to see its applications. */
export function LoadsMenu() {
  const { can } = useAuth();
  const { data: loads } = useMaster("loads");
  const addLoad = useAddLoad();
  const current = useRouterState({ select: (s) => (s.location.pathname.startsWith("/applications") ? (s.location.search as { load?: string }).load : undefined) });
  const [open, setOpen] = useState(Boolean(current));
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    if (await addLoad(name)) setName("");
    setBusy(false);
  }
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent/80">
        <Container className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate text-left">Load Numbers</span>
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="ml-6 mt-1 space-y-1 border-l border-sidebar-border pl-2">
          {can("masters.create") && (
            <form onSubmit={add} className="flex gap-1">
              <input aria-label="New load number" placeholder="Enter load number" className="h-8 min-w-0 flex-1 rounded border border-input bg-background px-2 text-xs" value={name} onChange={(e) => setName(e.target.value)} />
              <button type="submit" aria-label="Add load number" disabled={busy || !name.trim()} className="grid h-8 w-8 shrink-0 place-items-center rounded bg-primary text-primary-foreground disabled:opacity-40"><Plus className="h-4 w-4" /></button>
            </form>
          )}
          <div className="max-h-52 overflow-y-auto">
            {(loads ?? []).map((l) => (
              <Link key={l.id} to="/applications" search={{ load: l.name }} className={cn("block truncate rounded px-2 py-1 text-xs hover:bg-sidebar-accent/80", current === l.name && "bg-[#FF7E00]/12 font-medium text-[#c45f00]")}>{l.name}</Link>
            ))}
            {loads && !loads.length && <p className="px-2 py-1 text-xs text-muted-foreground">No load numbers yet</p>}
          </div>
          <Link to="/masters/loads" className="block px-2 py-1 text-xs font-medium text-primary hover:underline">Edit the list</Link>
        </div>
      )}
    </div>
  );
}
