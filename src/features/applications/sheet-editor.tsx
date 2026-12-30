import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { UseFormReturn } from "react-hook-form";
import { CalendarDays, Camera, Check, ImagePlus, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, fileUrl, uploadImage } from "@/lib/api";
import { applicationPayload, piecesPer, type ApplicationForm } from "./schema";
import { sourceOf, useFieldColours } from "./field-source";
import { SealCropDialog } from "./seal-crop-dialog";
import { takeSealPhoto } from "./seal-photo";

/**
 * Shows a company sheet exactly as it prints and lets the user type straight into its cells.
 * The server sends the layout and every calculated value, so the screen, the PDF and the Excel file always agree.
 */

export type SheetKind = "proforma" | "invoice" | "inr_invoice" | "packing_list" | "annexure" | "vgm";
export type Totals = { usd: number; inr: number; packages: number; net: number; gross: number; cif?: { inr: number; igst: { percent: number; tax: number } | null } | null };
export type PickOption = { value: string; label: string; hint?: string; id?: string; chosen?: boolean };
export type ListName = "items" | "containers" | "packing_lines" | "gst_bills" | "other_consignees" | "other_notify";

type FieldKind = "text" | "area" | "number" | "packages" | "date" | "photo";
type Part = { path: string; label: string; kind: FieldKind; pick?: string; text?: string; bold?: boolean };
type Font = { name: string; size: number; bold: boolean; underline: boolean };
type Box = {
  x: number; y: number; w: number; h: number; text: string;
  align: "left" | "center" | "right"; valign: "top" | "middle" | "bottom"; wrap: boolean; font: Font; color: string; fill?: string;
};
type LabelBox = Box & { fillW: number };
type CellBox = Box & Partial<Part> & { parts?: (string | Part)[] };
type Page = {
  width: number; height: number; cells: CellBox[]; labels: LabelBox[];
  rules: { x1: number; y1: number; x2: number; y2: number; w: number }[];
  pictures: { x: number; y: number; w: number; h: number; id: string }[];
  rows: { list: ListName; index: number; y: number; h: number }[];
};
type Layout = { pages: Page[]; totals: Totals; media?: Record<string, string> };

const GUTTER = 34;
const PAD = 2.5;
const LIST_LABEL: Record<ListName, string> = { items: "product", containers: "container", packing_lines: "weight row", gst_bills: "bill", other_consignees: "consignee", other_notify: "notify party" };
/** Lists that may be empty, so their only row can be removed too. */
export const OPTIONAL_LISTS: ListName[] = ["other_consignees", "other_notify"];
/** Cells where several options can be chosen one after the other. */
const MANY = ["supplier", "hsn", "header", "invoice_note", "packing_note"];
let mediaCache: Record<string, string> | null = null;

const get = (obj: any, path = "") => path.split(".").reduce((v, k) => v?.[k], obj);
const asText = (v: unknown) => (v == null ? "" : String(v));

function showDate(v: unknown) {
  const s = asText(v).trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return iso ? `${iso[3]}.${iso[2]}.${iso[1]}` : s;
}
/** Accepts 29.11.2025, 29/11/25 or 29-11-2025. Anything else is kept as typed. */
function readDate(v: string) {
  const m = /^\s*(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})\s*$/.exec(v);
  if (!m) return v.trim();
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3].length === 2 ? `20${m[3]}` : m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return v.trim();
  return date.toISOString().slice(0, 10);
}

let canvas: CanvasRenderingContext2D | null = null;
function textWidth(text: string, font: Font, size: number) {
  canvas ??= document.createElement("canvas").getContext("2d");
  if (!canvas) return 0;
  canvas.font = `${font.bold ? "700 " : ""}${size}px ${family(font.name)}`;
  return Math.max(...text.split("\n").map((l) => canvas!.measureText(l).width));
}
/** Largest size, down to 60%, at which every line of text fits the cell. */
function fitSize(text: string, font: Font, size: number, width: number) {
  if (typeof document === "undefined" || !text) return size;
  const widest = textWidth(text, font, size);
  return widest > width ? Math.max(size * 0.6, (size * width) / widest) : size;
}
const family = (name: string) =>
  /bookman|antiqua|times|georgia/i.test(name) ? `"${name}", "Bookman Old Style", Georgia, "Times New Roman", serif` : `"${name}", Arial, Helvetica, sans-serif`;

type Props = {
  form: UseFormReturn<ApplicationForm>;
  kind: SheetKind;
  disabled?: boolean;
  options: (pick: string, path: string) => PickOption[];
  /** May return the text to show, when that is not simply the option itself. */
  onPick: (pick: string, path: string, option: PickOption) => string | void;
  /** Cells only an admin may change. */
  locked?: (path: string) => boolean;
  onAdd: (list: ListName) => void;
  onRemove: (list: ListName, index: number) => void;
  onTotals: (t: Totals) => void;
};

export function SheetEditor({ form, kind, disabled, locked, options, onPick, onAdd, onRemove, onTotals }: Props) {
  const values = form.watch();
  const holder = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const [layouts, setLayouts] = useState<Partial<Record<SheetKind, { layout: Layout; sent: ApplicationForm }>>>({});
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!holder.current) return;
    const watcher = new ResizeObserver(([e]) => setRoom(e.contentRect.width));
    watcher.observe(holder.current);
    return () => watcher.disconnect();
  }, []);

  const snapshot = JSON.stringify(values);
  const drawn = useRef<SheetKind | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    const wait = drawn.current === kind ? 200 : 0;
    const timer = setTimeout(async () => {
      const sent = JSON.parse(snapshot) as ApplicationForm;
      try {
        const layout = await api<Layout>("/api/applications/layout", {
          method: "POST",
          json: { type: kind, application: applicationPayload(sent), images: !mediaCache || !hasAllImages(layoutsRef.current[kind]?.layout) },
          signal: stop.signal,
        });
        if (stop.signal.aborted) return;
        if (layout.media) mediaCache = { ...mediaCache, ...layout.media };
        drawn.current = kind;
        setLayouts((all) => ({ ...all, [kind]: { layout, sent } }));
        setError("");
        onTotals(layout.totals);
      } catch (e: any) {
        if (!stop.signal.aborted) setError(e.message || "The sheet could not be updated.");
      }
    }, wait);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [snapshot, kind, retry]); // eslint-disable-line react-hooks/exhaustive-deps

  const layoutsRef = useRef(layouts);
  layoutsRef.current = layouts;
  const current = layouts[kind];

  const change = useCallback(
    (path: string, value: unknown) => {
      form.setValue(path as any, value as any, { shouldDirty: true });
      const pieces = path.endsWith(".unit") ? piecesPer(String(value)) : null;
      if (pieces) form.setValue(path.replace(/unit$/, "pcs_per_unit") as any, pieces as any, { shouldDirty: true });
    },
    [form],
  );

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const el = e.target as HTMLElement;
    if (e.defaultPrevented || !el.matches("[data-cell]")) return;
    const area = el.tagName === "TEXTAREA";
    if (e.key === "Enter" && !(area && e.shiftKey)) {
      e.preventDefault();
      moveFocus(el, 1);
    } else if (!area && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      moveFocus(el, e.key === "ArrowDown" ? 1 : -1);
    }
  }

  return (
    <div ref={holder} onKeyDown={onKeyDown}>
      {error && (
        <div role="alert" className="mb-2 flex items-center justify-between gap-2 rounded border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          <span>{error} What you typed is still here, but the totals may be out of date.</span>
          <button type="button" className="font-medium underline" onClick={() => setRetry((n) => n + 1)}>Try again</button>
        </div>
      )}
      {!current && !error && <div className="rounded border bg-white p-16 text-center text-sm text-muted-foreground">Opening the sheet…</div>}
      {current && (
        <div className="flex flex-col gap-6 overflow-x-auto pb-2 [&>*]:mx-auto [&>*]:shrink-0">
          {current.layout.pages.map((page, i) => (
            <SheetPage
              key={i}
              page={page}
              k={Math.max(1.05, Math.min(1.6, (room - GUTTER - 2) / page.width || 1.2))}
              values={values}
              sent={current.sent}
              disabled={disabled}
              locked={locked}
              change={change}
              options={options}
              onPick={onPick}
              onAdd={onAdd}
              onRemove={onRemove}
            />
          ))}
        </div>
      )}
    </div>
  );
}

const hasAllImages = (layout?: Layout) => Boolean(layout?.pages.every((p) => p.pictures.every((pic) => mediaCache?.[pic.id])));

/** Moves to the nearest cell above or below, like Enter and the arrow keys in Excel. */
function moveFocus(from: HTMLElement, dir: 1 | -1) {
  const sheet = from.closest("[data-sheet]");
  if (!sheet) return;
  const a = from.getBoundingClientRect();
  let best: { el: HTMLElement; score: number } | null = null;
  for (const el of sheet.querySelectorAll<HTMLElement>("[data-cell]:not(:disabled)")) {
    const b = el.getBoundingClientRect();
    const gap = dir === 1 ? b.top - a.bottom : a.top - b.bottom;
    if (el === from || gap < -3) continue;
    const sideways = Math.max(0, b.left - a.right, a.left - b.right);
    const score = gap + sideways * 4;
    if (!best || score < best.score) best = { el, score };
  }
  best?.el.focus();
}

type PageProps = Pick<Props, "disabled" | "locked" | "options" | "onPick" | "onAdd" | "onRemove"> & {
  page: Page; k: number; values: ApplicationForm; sent: ApplicationForm; change: (path: string, value: unknown) => void;
};

function SheetPage({ page, k, values, sent, disabled, locked, change, options, onPick, onAdd, onRemove }: PageProps) {
  const lastOf = useMemo(() => {
    const m = new Map<ListName, number>();
    page.rows.forEach((r) => m.set(r.list, Math.max(m.get(r.list) ?? 0, r.index)));
    return m;
  }, [page.rows]);
  const seen = new Map<string, number>();
  const cellProps = { values, sent, disabled, locked, change, options, onPick, k };

  return (
    <div className="relative" style={{ width: page.width * k + GUTTER, height: page.height * k + 2 }}>
      {!disabled && page.rows.map((r) => (
        <div key={`${r.list}${r.index}`} className="absolute left-0 flex items-center justify-end gap-0.5 print:hidden" style={{ top: r.y * k, height: r.h * k, width: GUTTER - 3 }}>
          {((lastOf.get(r.list) ?? 0) > 0 || OPTIONAL_LISTS.includes(r.list)) && (
            <button type="button" tabIndex={-1} title={`Remove this ${LIST_LABEL[r.list]}`} aria-label={`Remove ${LIST_LABEL[r.list]} ${r.index + 1}`} className="rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => onRemove(r.list, r.index)}>
              <Trash2 className="h-3 w-3" />
            </button>
          )}
          {lastOf.get(r.list) === r.index && (
            <button type="button" tabIndex={-1} title={`Add a ${LIST_LABEL[r.list]}`} aria-label={`Add a ${LIST_LABEL[r.list]}`} className="rounded bg-primary/10 p-0.5 text-primary hover:bg-primary hover:text-primary-foreground" onClick={() => onAdd(r.list)}>
              <Plus className="h-3 w-3" />
            </button>
          )}
        </div>
      ))}
      <div data-sheet className="absolute top-0 bg-white text-black shadow-sm" style={{ left: GUTTER, width: page.width * k, height: page.height * k }}>
        {page.labels.map((b, i) => b.fill && <div key={`f${i}`} className="absolute" style={{ left: b.x * k, top: b.y * k, width: b.fillW * k, height: b.h * k, background: b.fill }} />)}
        {page.pictures.map((p, i) => mediaCache?.[p.id] && <img key={`p${i}`} src={mediaCache[p.id]} alt="" className="absolute" style={{ left: p.x * k, top: p.y * k, width: p.w * k, height: p.h * k }} />)}
        {page.labels.map((b, i) => b.text && <Label key={`t${i}`} box={b} k={k} />)}
        {page.cells.map((c) => {
          const id = c.path ?? c.parts!.filter((p): p is Part => typeof p !== "string").map((p) => p.path).join("+");
          const nth = seen.get(id) ?? 0;
          seen.set(id, nth + 1);
          if (c.kind === "photo") return <PhotoCell key={`${id}#${nth}`} cell={c as CellBox & Part} {...cellProps} />;
          return c.parts ? <PartsCell key={`${id}#${nth}`} cell={c} {...cellProps} /> : <Cell key={`${id}#${nth}`} cell={c as CellBox & Part} {...cellProps} />;
        })}
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={page.width * k} height={page.height * k} aria-hidden>
          {page.rules.map((l, i) => <line key={i} x1={l.x1 * k} y1={l.y1 * k} x2={l.x2 * k} y2={l.y2 * k} stroke="#000" strokeWidth={Math.max(0.8, l.w * k * 0.8)} />)}
        </svg>
      </div>
    </div>
  );
}

const JUSTIFY = { left: "flex-start", center: "center", right: "flex-end" } as const;
const ITEMS = { top: "flex-start", middle: "center", bottom: "flex-end" } as const;

function boxStyle(b: Box, k: number, text: string): React.CSSProperties {
  const size = b.font.size * k;
  return {
    left: b.x * k,
    top: b.y * k,
    width: b.w * k,
    height: b.h * k,
    padding: `0 ${PAD * k}px`,
    fontFamily: family(b.font.name),
    fontSize: b.wrap ? size : fitSize(text, b.font, size, (b.w - PAD * 2) * k - 1),
    fontWeight: b.font.bold ? 700 : 400,
    textDecoration: b.font.underline ? "underline" : undefined,
    textAlign: b.align,
    color: b.color,
    lineHeight: 1.2,
  };
}

function Label({ box, k }: { box: Box; k: number }) {
  return (
    <div className="absolute flex" style={{ ...boxStyle(box, k, box.text), justifyContent: JUSTIFY[box.align], alignItems: ITEMS[box.valign] }}>
      <span style={{ whiteSpace: box.wrap ? "pre-wrap" : "pre" }}>{box.text}</span>
    </div>
  );
}

type CellProps = Pick<PageProps, "values" | "sent" | "disabled" | "locked" | "change" | "options" | "onPick" | "k">;

function useField(part: Part, { values, sent, change }: CellProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const raw = get(values, part.path);
  const settled = asText(raw) === asText(get(sent, part.path));
  const typed = part.kind === "date" ? showDate(raw) : asText(raw);
  // While typing show exactly what was typed. Otherwise show the sheet's own text, which includes formats and calculated values.
  const shown = draft ?? (settled ? (part.text ?? "") : typed);

  function type(v: string) {
    if (part.kind === "number" || part.kind === "packages") {
      const clean = v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
      setDraft(clean);
      // Keep the last good number while something like "12." is being typed.
      if (part.kind === "number") change(part.path, clean === "" ? null : Number(clean) || 0);
      return;
    }
    setDraft(v);
    if (part.kind !== "date") change(part.path, v);
  }
  function finish() {
    if (draft != null && part.kind === "date") {
      const next = readDate(draft);
      if (showDate(next) !== showDate(raw)) change(part.path, next);
    }
    if (draft != null && part.kind === "packages" && draft !== (part.text ?? "")) {
      // The sheet works packages out as quantity x pieces per set, so keep that link when it divides evenly.
      const row = part.path.replace(/\.packages$/, "");
      const qty = Number(get(values, `${row}.quantity`)) || 0;
      const pkgs = Number(draft) || 0;
      const per = qty && pkgs && pkgs % qty === 0 ? pkgs / qty : null;
      change(`${row}.pcs_per_unit`, per);
      change(part.path, pkgs || null);
    }
    setDraft(null);
  }
  const start = () => setDraft(part.kind === "packages" || typed === "" ? (part.text ?? "") : typed);
  return { shown, auto: typed === "" && (draft == null || draft === part.text) && shown !== "", start, type, finish, editing: draft != null, setDraft };
}

type TextInput = HTMLInputElement | HTMLTextAreaElement;
/** Entering a cell selects its contents, so typing replaces them as in Excel. A second click places the cursor. */
function useSelectOnEnter(ref: React.RefObject<TextInput | null>, editing: boolean) {
  const entered = useRef(false);
  useLayoutEffect(() => {
    if (!editing || document.activeElement !== ref.current) return;
    entered.current = true;
    ref.current?.select();
  }, [editing, ref]);
  return (e: React.MouseEvent<TextInput>) => {
    if (!entered.current) return;
    entered.current = false;
    if (e.currentTarget.selectionStart === e.currentTarget.selectionEnd) e.currentTarget.select();
    e.preventDefault();
  };
}

const CELL = "outline-none focus:bg-white focus:ring-2 focus:ring-primary disabled:bg-transparent disabled:opacity-100";
const TINT = "bg-[#fff8dc]/80 hover:bg-[#fff1b8]";
/** Red, blue or green on screen, by where the value comes from. A value the sheet worked out itself is always green. */
function useMark(part: Part, auto: boolean, disabled?: boolean) {
  const [on] = useFieldColours();
  if (disabled || !on) return TINT;
  return `mark-${auto && !part.pick ? "auto" : sourceOf(part.path, part.pick)}`;
}

function Cell({ cell, ...rest }: { cell: CellBox & Part } & CellProps) {
  const { k, options, onPick, change } = rest;
  const locked = Boolean(rest.locked?.(cell.path));
  const disabled = rest.disabled || locked;
  const seal = /^(containers\.\d+)\.(line|electronic)_seal_no$/.exec(cell.path);
  const f = useField(cell, rest);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState(-1);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const calendar = useRef<HTMLInputElement>(null);
  const onMouseUp = useSelectOnEnter(ref, f.editing);

  // The ticks in the list follow the cell's own text.
  const chosenText = MANY.includes(cell.pick ?? "") ? asText(get(rest.values, cell.path)) : "";
  const list = useMemo(() => {
    if (!open || !cell.pick) return [];
    const all = options(cell.pick, cell.path);
    const q = filter.trim().toLowerCase();
    return (q ? all.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(q)) : all).slice(0, 60);
  }, [open, cell.pick, cell.path, options, filter, chosenText]);

  function choose(o: PickOption) {
    f.setDraft(onPick(cell.pick!, cell.path, o) ?? o.value);
    setFilter("");
    setOpen(MANY.includes(cell.pick!));
  }
  function keys(e: React.KeyboardEvent) {
    if (!open || !list.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      choose(list[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  }

  const tint = useMark(cell, f.auto, rest.disabled);
  const style: React.CSSProperties = { ...boxStyle({ ...cell, wrap: false }, k, f.shown), color: f.auto ? "#5b6472" : cell.color };
  const common = {
    "data-cell": true,
    "aria-label": cell.label,
    title: locked ? `${cell.label}. Only an admin can change it.` : cell.label,
    disabled,
    value: f.shown,
    onFocus: () => {
      if (f.editing) return; // Coming back from another window: carry on where the user was.
      f.start();
      setFilter("");
      setActive(-1);
      setOpen(Boolean(cell.pick));
    },
    onMouseUp,
    onClick: () => cell.pick && setOpen(true),
    onChange: (e: React.ChangeEvent<any>) => {
      f.type(e.target.value);
      setFilter(e.target.value);
      setActive(-1);
      if (cell.pick) setOpen(true);
    },
    onBlur: () => {
      if (document.activeElement === ref.current) return; // Only the window lost focus, not the cell.
      f.finish();
      setOpen(false);
    },
    onKeyDown: keys,
  };

  if (cell.kind === "area") {
    return (
      <>
        <textarea ref={ref} {...common} placeholder={cell.pick ? "Type a note, or choose one from the list" : undefined} className={`absolute resize-none overflow-hidden border-0 ${CELL} ${tint} focus:z-10 focus:overflow-auto`} style={{ ...style, whiteSpace: f.editing ? "pre-wrap" : "pre", lineHeight: `${(cell.h * k) / Math.max(2, Math.round(cell.h / 15))}px` }} />
        {open && list.length > 0 && ref.current && <PickList anchor={ref.current} list={list} active={active} onChoose={choose} />}
      </>
    );
  }
  return (
    <>
      <input
        ref={ref}
        {...common}
        placeholder={cell.pick === "pi_note" && !f.shown && asText(get(rest.values, cell.path)).trim() ? "Same container as the next product" : undefined}
        autoComplete="off"
        inputMode={cell.kind === "number" || cell.kind === "packages" ? "decimal" : undefined}
        role={cell.pick ? "combobox" : undefined}
        aria-expanded={cell.pick ? open : undefined}
        className={`absolute border-0 placeholder:font-normal placeholder:italic placeholder:text-slate-400 ${CELL} ${tint}`}
        style={style}
      />
      {cell.kind === "date" && !disabled && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Choose ${cell.label.toLowerCase()}`}
          className="absolute text-muted-foreground hover:text-primary"
          style={{ left: (cell.x + cell.w) * k - 18, top: (cell.y + cell.h / 2) * k - 7 }}
          onClick={() => calendar.current?.showPicker?.()}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          <input
            ref={calendar}
            type="date"
            tabIndex={-1}
            aria-hidden
            className="pointer-events-none absolute right-0 top-full h-0 w-0 opacity-0"
            value={/^\d{4}-\d{2}-\d{2}/.test(readDate(asText(get(rest.values, cell.path)))) ? readDate(asText(get(rest.values, cell.path))).slice(0, 10) : ""}
            onChange={(e) => e.target.value && change(cell.path, e.target.value)}
          />
        </button>
      )}
      {seal && !disabled && (
        <SealCamera
          label={cell.label}
          style={{ left: (cell.x + cell.w) * k - 18, top: cell.y * k - 1 }}
          hasPhoto={Boolean(get(rest.values, `${seal[1]}.${seal[2]}_seal_photo_url`))}
          onFile={(file, crop) => takeSealPhoto(file, crop, asText(get(rest.values, cell.path)), (number) => change(cell.path, number), (url) => change(`${seal[1]}.${seal[2]}_seal_photo_url`, url))}
        />
      )}
      {open && list.length > 0 && ref.current && <PickList anchor={ref.current} list={list} active={active} onChoose={choose} />}
    </>
  );
}

/** Takes a photo of the seal, lets the user crop to the number, then fills it in. */
function SealCamera({ label, style, hasPhoto, onFile }: { label: string; style: React.CSSProperties; hasPhoto: boolean; onFile: (file: File, crop: File) => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<File | null>(null);
  return (
    <>
      <label
        title={busy ? "Reading the photo…" : hasPhoto ? "Photo added. Click to use another one" : "Upload a photo of the seal, crop the number, and fill it in"}
        className={`absolute z-[1] cursor-pointer rounded p-0.5 focus-within:ring-2 focus-within:ring-primary ${hasPhoto ? "text-green-700" : "text-primary"} hover:bg-white`}
        style={style}
      >
        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
        <input
          type="file"
          accept="image/jpeg,image/png"
          aria-label={`Photo for the ${label.toLowerCase()}`}
          disabled={busy}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) setPending(file);
          }}
        />
      </label>
      <SealCropDialog
        file={pending}
        open={Boolean(pending)}
        label={label}
        onCancel={() => setPending(null)}
        onCropped={async (file, crop) => {
          setPending(null);
          setBusy(true);
          await onFile(file, crop);
          setBusy(false);
        }}
      />
    </>
  );
}

function PickList({ anchor, list, active, onChoose }: { anchor: HTMLElement; list: PickOption[]; active: number; onChoose: (o: PickOption) => void }) {
  const [, redraw] = useState(0);
  const box = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const move = (e: Event) => {
      if (e.target !== box.current) redraw((n) => n + 1);
    };
    window.addEventListener("scroll", move, true);
    window.addEventListener("resize", move);
    return () => {
      window.removeEventListener("scroll", move, true);
      window.removeEventListener("resize", move);
    };
  }, []);
  useEffect(() => {
    box.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);
  const r = anchor.getBoundingClientRect();
  const below = window.innerHeight - r.bottom;
  const up = below < 200 && r.top > below;
  const width = Math.max(240, r.width);
  return createPortal(
    <ul
      ref={box}
      role="listbox"
      className="fixed z-50 overflow-auto rounded border bg-popover py-1 text-popover-foreground shadow-lg"
      style={{ left: Math.max(4, Math.min(r.left, window.innerWidth - width - 8)), width, maxHeight: Math.min(260, (up ? r.top : below) - 12), ...(up ? { bottom: window.innerHeight - r.top + 2 } : { top: r.bottom + 2 }) }}
    >
      {list.map((o, i) => (
        <li
          key={`${o.id ?? o.value}${i}`}
          role="option"
          aria-selected={i === active}
          className={`cursor-pointer px-3 py-1.5 text-[13px] ${i === active ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
          onMouseDown={(e) => {
            e.preventDefault();
            onChoose(o);
          }}
        >
          {o.chosen && <Check className="mr-1 inline h-3.5 w-3.5" />}
          {o.label}
          {o.hint && <span className={`ml-2 text-[11px] ${i === active ? "" : "text-muted-foreground"}`}>{o.hint}</span>}
        </li>
      ))}
    </ul>,
    document.body,
  );
}

/** The product photo. Click it to choose a picture, or drop one on it. */
function PhotoCell({ cell, values, disabled, change, k }: { cell: CellBox & Part } & CellProps) {
  const [busy, setBusy] = useState(false);
  const saved = asText(get(values, cell.path));
  const [missing, setMissing] = useState("");
  const url = saved === missing ? "" : saved;
  const what = cell.path === "brand_logo_url" ? "brand logo" : "photo";
  const pad = 5 * k;
  async function upload(file?: File) {
    if (!file || disabled) return;
    setBusy(true);
    try {
      change(cell.path, await uploadImage(file, "products"));
    } catch (e: any) {
      toast.error(e.message ?? "The photo could not be uploaded");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="group absolute" style={{ left: cell.x * k, top: cell.y * k, width: cell.w * k, height: cell.h * k, padding: pad }}>
      <label
        title={disabled ? undefined : url ? `Change ${what}` : `Add ${what}`}
        className={`relative flex h-full w-full items-center justify-center rounded focus-within:ring-2 focus-within:ring-primary ${disabled ? "" : "cursor-pointer"} ${url || disabled ? "" : `border border-dashed border-amber-400 ${TINT}`}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void upload(e.dataTransfer.files?.[0]);
        }}
      >
        {url && <img src={fileUrl(url)} alt={cell.label} onError={() => setMissing(url)} className="max-h-full max-w-full object-contain" />}
        {!disabled && (!url || busy) && (
          <span className="flex flex-col items-center gap-1 bg-white/70 px-1 text-center text-[11px] text-muted-foreground">
            <ImagePlus className="h-5 w-5" /> {busy ? "Uploading…" : `Add ${what}`}
          </span>
        )}
        <input
          type="file"
          accept="image/jpeg,image/png"
          aria-label={cell.label}
          disabled={disabled || busy}
          className="sr-only"
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {url && !disabled && (
        <button type="button" tabIndex={-1} aria-label={`Remove ${what}`} title={`Remove ${what}`} className="absolute right-1 top-1 rounded bg-white p-1 text-muted-foreground opacity-0 shadow hover:text-destructive focus:opacity-100 group-hover:opacity-100" onClick={() => change(cell.path, "")}>
          <Trash2 className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

/** A cell that mixes fixed words with one or more values, such as "23653 KGS + 3810 KGS = 27463 KGS". */
function PartsCell({ cell, ...rest }: { cell: CellBox } & CellProps) {
  const { k } = rest;
  const lines: (string | Part)[][] = [[]];
  for (const p of cell.parts!) {
    if (typeof p !== "string") lines[lines.length - 1].push(p);
    else
      p.split("\n").forEach((t, i) => {
        if (i) lines.push([]);
        if (t) lines[lines.length - 1].push(t);
      });
  }
  const text = lines.map((l) => l.map((p) => (typeof p === "string" ? p : `${p.text || "0000"} `)).join("")).join("\n");
  return (
    <div className="absolute flex flex-col" style={{ ...boxStyle({ ...cell, wrap: false }, k, text), justifyContent: ITEMS[cell.valign], alignItems: JUSTIFY[cell.align] }}>
      {lines.map((line, i) => (
        <div key={i} className="flex max-w-full items-center whitespace-pre">
          {line.map((p, j) => (typeof p === "string" ? <span key={j}>{p}</span> : <PartInput key={p.path} part={p} font={cell.font} grow={line.length === 2 && j === 1} {...rest} />))}
        </div>
      ))}
    </div>
  );
}

function PartInput({ part, font, grow, ...rest }: { part: Part; font: Font; grow: boolean } & CellProps) {
  const f = useField(part, rest);
  const ref = useRef<HTMLInputElement>(null);
  const onMouseUp = useSelectOnEnter(ref, f.editing);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState(-1);
  const q = filter.trim().toLowerCase();
  const list = open && part.pick ? rest.options(part.pick, part.path).filter((o) => !q || `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(q)) : [];
  function choose(o: PickOption) {
    f.setDraft(rest.onPick(part.pick!, part.path, o) ?? o.value);
    setOpen(false);
  }
  const weight = part.bold ?? font.bold;
  const tint = useMark(part, f.auto, rest.disabled);
  return (
    <>
    <input
      ref={ref}
      onMouseUp={onMouseUp}
      role={part.pick ? "combobox" : undefined}
      aria-expanded={part.pick ? open : undefined}
      onClick={() => part.pick && setOpen(true)}
      onKeyDown={(e) => {
        if (!list.length) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length);
        } else if (e.key === "Enter" && list[active]) {
          e.preventDefault();
          choose(list[active]);
        } else if (e.key === "Escape") {
          e.preventDefault();
          setOpen(false);
        }
      }}
      data-cell
      aria-label={part.label}
      title={part.label}
      disabled={rest.disabled}
      autoComplete="off"
      inputMode={part.kind === "number" ? "decimal" : undefined}
      value={f.shown}
      onFocus={() => {
        if (f.editing) return;
        f.start();
        setFilter("");
        setActive(-1);
        setOpen(Boolean(part.pick));
      }}
      onChange={(e) => {
        f.type(e.target.value);
        setFilter(e.target.value);
        setActive(-1);
        if (part.pick) setOpen(true);
      }}
      onBlur={(e) => {
        if (document.activeElement === e.currentTarget) return;
        f.finish();
        setOpen(false);
      }}
      className={`border-0 p-0 ${CELL} ${tint}`}
      style={{ font: "inherit", fontWeight: weight ? 700 : 400, color: f.auto ? "#5b6472" : "inherit", lineHeight: 1.1, textAlign: grow ? "left" : "center", maxWidth: "100%", width: Math.max((grow ? 90 : 34) * rest.k, textWidth(f.shown, { ...font, bold: weight }, font.size * rest.k) + 8 * rest.k) }}
    />
    {open && list.length > 0 && ref.current && <PickList anchor={ref.current} list={list} active={active} onChoose={choose} />}
    </>
  );
}
