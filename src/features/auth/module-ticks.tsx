import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

interface Module { key: string; section: string; label: string; hint?: string }
interface Choices { modules: Module[]; roles: Record<string, string[]> }

export const useModules = () => useQuery({ queryKey: ["modules"], queryFn: () => api<Choices>("/api/users/modules"), staleTime: Infinity });

/** One tick for each module a user may open. */
export function ModuleTicks({ value, onChange }: { value: string[]; onChange: (keys: string[]) => void }) {
  const { data, error } = useModules();
  if (error) return <p className="text-sm text-destructive">The modules could not be loaded. {(error as Error).message}</p>;
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const work = data.modules.filter((m) => m.key !== "everyone").map((m) => m.key);
  const set = (keys: string[], on: boolean) => onChange(on ? [...new Set([...value, ...keys])] : value.filter((k) => !keys.includes(k)));
  return (
    <div className="space-y-3 rounded border p-3">
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => set(work, true)}>Tick all</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => onChange([])}>Clear all</Button>
      </div>
      {[...new Set(data.modules.map((m) => m.section))].map((section) => (
        <fieldset key={section}>
          <legend className="gov-label mb-1">{section}</legend>
          <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
            {data.modules.filter((m) => m.section === section).map((m) => (
              <label key={m.key} className="flex cursor-pointer items-start gap-2 text-sm">
                <Checkbox className="mt-0.5" checked={value.includes(m.key)} onCheckedChange={(on) => set([m.key], on === true)} />
                <span>{m.label}{m.hint && <span className="block text-[11px] leading-4 text-muted-foreground">{m.hint}</span>}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
