import { useState } from "react";
import { Check, ChevronDown, Plus, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";

export type Choice = { value: string; label: string; hint?: string };

/** A drop-down where several options can be ticked. With `onCreate`, something not in the list can be added too. */
export function MultiSelect({ label, options, chosen, onToggle, onCreate, disabled, empty = "Nothing in the list yet" }: {
  label: string;
  options: Choice[];
  /** What is ticked now. Values missing from the options are still shown. */
  chosen: Choice[];
  onToggle: (value: string, on: boolean) => void;
  onCreate?: (text: string) => void;
  disabled?: boolean;
  empty?: string;
}) {
  const [filter, setFilter] = useState("");
  const q = filter.trim().toLowerCase();
  const on = new Set(chosen.map((c) => c.value));
  const all = [...options, ...chosen.filter((c) => !options.some((o) => o.value === c.value))];
  const list = q ? all.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(q)) : all;
  const canCreate = Boolean(onCreate && q && !all.some((o) => o.label.toLowerCase() === q));
  function create() {
    onCreate?.(filter.trim());
    setFilter("");
  }
  return (
    <div className="space-y-1.5">
      <Popover onOpenChange={() => setFilter("")}>
        <PopoverTrigger asChild>
          <button type="button" disabled={disabled} className="flex h-9 w-full items-center justify-between gap-2 rounded border border-input bg-background px-3 text-left text-sm disabled:opacity-60">
            <span className="truncate">{label}{chosen.length > 0 && ` (${chosen.length})`}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(420px,90vw)] p-2">
          <Input
            autoFocus
            aria-label={`Search: ${label}`}
            placeholder={onCreate ? "Search, or type a new one" : "Search"}
            className="h-8"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (canCreate) create();
            }}
          />
          <div role="listbox" aria-multiselectable aria-label={label} className="mt-2 max-h-64 overflow-auto">
            {canCreate && (
              <button type="button" className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-primary hover:bg-muted" onClick={create}>
                <Plus className="h-4 w-4" /> Add "{filter.trim()}"
              </button>
            )}
            {list.map((o) => (
              <button key={o.value} type="button" role="option" aria-selected={on.has(o.value)} className="flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted" onClick={() => onToggle(o.value, !on.has(o.value))}>
                <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border ${on.has(o.value) ? "border-primary bg-primary text-primary-foreground" : "border-input"}`}>{on.has(o.value) && <Check className="h-3 w-3" />}</span>
                <span className="min-w-0">
                  {o.label}
                  {o.hint && <span className="block truncate text-xs text-muted-foreground">{o.hint}</span>}
                </span>
              </button>
            ))}
            {!list.length && !canCreate && <p className="px-2 py-3 text-xs text-muted-foreground">{q ? "No match" : empty}</p>}
          </div>
        </PopoverContent>
      </Popover>
      {chosen.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {chosen.map((c) => (
            <span key={c.value} className="inline-flex max-w-full items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-xs">
              <span className="truncate">{c.label}</span>
              {!disabled && (
                <button type="button" aria-label={`Remove ${c.label}`} className="hover:text-destructive" onClick={() => onToggle(c.value, false)}>
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
