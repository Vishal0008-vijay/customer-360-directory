// Small UI kit used by the generated screens. Styled with Tailwind + theme variables (theme.css).
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Inbox,
  Info,
  LayoutGrid,
  Loader2,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";

import { discardQueued, retryQueued, useChart, useFieldValues, useOfflineQueue, useScreenCount } from "../lib/api";
import { formatValue, toInputValue } from "../lib/format";

const SPAN: Record<number, string> = {
  1: "md:col-span-1", 2: "md:col-span-2", 3: "md:col-span-3", 4: "md:col-span-4",
  5: "md:col-span-5", 6: "md:col-span-6", 7: "md:col-span-7", 8: "md:col-span-8",
  9: "md:col-span-9", 10: "md:col-span-10", 11: "md:col-span-11", 12: "md:col-span-12",
};

/** Width on phones: everything is full width except count tiles (two per row). */
const PHONE_SPAN: Record<number, string> = { 6: "col-span-6", 12: "col-span-12" };

export function Cell({ span = 12, phone = 12, children }: { span?: number; phone?: number; children: ReactNode }) {
  return <div className={(PHONE_SPAN[phone] || PHONE_SPAN[12]) + " " + (SPAN[span] || SPAN[12])}>{children}</div>;
}

export function Screen({ title, description, actions, children }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 md:px-8 md:py-8">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--app-text)] md:text-3xl">{title}</h1>
          {description ? <p className="mt-1 max-w-3xl text-sm text-slate-500">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      {title ? <h2 className="text-sm font-semibold text-slate-700">{title}</h2> : null}
      <div className="grid grid-cols-12 gap-4">{children}</div>
    </section>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={"rounded-2xl border border-[var(--app-border)] bg-white shadow-sm " + (className || "")}>{children}</div>;
}

export function Spinner({ label = "Loading from SAP…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      {label}
    </div>
  );
}

export function EmptyState({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-[var(--app-background)] text-slate-400">
        <Inbox className="size-6" aria-hidden="true" />
      </span>
      <p className="max-w-sm text-sm text-slate-500">{text}</p>
      {action}
    </div>
  );
}

export function StateMessage({ loading, error }: { loading?: boolean; error?: string | null }) {
  if (loading) return <Spinner />;
  if (error)
    return (
      <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{error}</span>
      </div>
    );
  return null;
}

export function Notice({ tone, children, onClose }: { tone: "success" | "info" | "warning"; children: ReactNode; onClose?: () => void }) {
  const styles = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    info: "border-sky-200 bg-sky-50 text-sky-900",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
  }[tone];
  const Icon = tone === "success" ? CheckCircle2 : tone === "warning" ? AlertTriangle : Info;
  return (
    <div className={"flex items-start gap-2 rounded-xl border px-4 py-3 text-sm " + styles} role="status">
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {onClose ? (
        <button type="button" onClick={onClose} className="opacity-60 hover:opacity-100" aria-label="Dismiss">
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

export function Heading({ text }: { text: string }) {
  return <p className="text-base font-semibold text-[var(--app-text)]">{text}</p>;
}

/** Status chip coloured by meaning (open, in progress, done, blocked), otherwise neutral. */
export function StatusBadge({ value }: { value: unknown }) {
  const text = formatValue(value);
  if (text === "—") return <span className="text-slate-400">—</span>;
  const t = text.toLowerCase();
  const tone = /block|reject|error|fail|cancel|overdue|locked|delet/.test(t)
    ? "bg-red-50 text-red-700 ring-red-200"
    : /complet|done|closed|posted|deliver|releas|approv|paid|^c$|^yes$|true/.test(t)
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : /progress|partial|pending|wait|park|hold|^b$/.test(t)
        ? "bg-amber-50 text-amber-800 ring-amber-200"
        : /open|new|creat|^a$|draft/.test(t)
          ? "bg-sky-50 text-sky-700 ring-sky-200"
          : "bg-slate-100 text-slate-700 ring-slate-200";
  return <span className={"inline-flex max-w-full items-center truncate rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset " + tone}>{text}</span>;
}

export function KpiCard({ label, value, onClick, icon: Icon }: { label: string; value: ReactNode; onClick?: () => void; icon?: LucideIcon }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="group flex w-full items-center gap-4 rounded-2xl border border-[var(--app-border)] bg-white p-4 text-left shadow-sm transition hover:shadow-md disabled:cursor-default disabled:hover:shadow-sm"
    >
      {Icon ? (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary)]/10 text-[var(--app-primary)]">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      ) : null}
      <span className="min-w-0">
        <span className="block text-2xl font-bold tabular-nums text-[var(--app-text)] md:text-3xl">{value}</span>
        <span className="block truncate text-xs font-medium text-slate-500">{label}</span>
      </span>
    </button>
  );
}

/** Count tile of a list screen: the real number of records in SAP (with the screen's filters). */
export function CountTile({ label, screenId, onClick, icon }: { label: string; screenId: string; onClick?: () => void; icon?: LucideIcon }) {
  const { count, atLeast, error } = useScreenCount(screenId);
  const value = error ? "!" : count === null ? "…" : count.toLocaleString() + (atLeast ? "+" : "");
  return <KpiCard label={label} value={<span title={error || undefined}>{value}</span>} {...(onClick ? { onClick } : {})} {...(icon ? { icon } : {})} />;
}

/** Bar chart of a list screen's records grouped by a field (counts, or the sum of a number field). */
export function ChartCard({ title, chartId }: { title: string; chartId: string }) {
  const { points, partial, error } = useChart(chartId);
  const max = points && points.length ? Math.max(...points.map((p) => p.value), 1) : 1;
  return (
    <Card className="h-full p-5">
      <p className="text-sm font-semibold text-[var(--app-text)]">{title}</p>
      {error ? (
        <p className="mt-3 text-sm text-red-700">{error}</p>
      ) : !points ? (
        <Spinner />
      ) : points.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No data yet.</p>
      ) : (
        <div className="mt-4 space-y-2.5">
          {points.map((p) => (
            <div key={p.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-xs">
              <span className="truncate text-slate-600" title={p.label}>{p.label}</span>
              <div className="h-2.5 rounded-full bg-[var(--app-background)]">
                <div className="h-2.5 rounded-full bg-[var(--app-primary)]" style={{ width: Math.max((p.value / max) * 100, 2) + "%" }} />
              </div>
              <span className="w-12 text-right font-semibold tabular-nums">{p.value.toLocaleString()}</span>
            </div>
          ))}
          {partial ? <p className="text-[11px] text-slate-400">Based on the first 2,000 records.</p> : null}
        </div>
      )}
    </Card>
  );
}

/** Workflow card on the home page: icon, what the workflow is for and (optionally) how many records wait. */
export function LinkCard({
  title,
  description,
  onClick,
  icon: Icon,
  countScreenId,
}: {
  title: string;
  description?: string;
  onClick: () => void;
  icon?: LucideIcon;
  countScreenId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex h-full w-full flex-col items-start gap-3 rounded-2xl border border-[var(--app-border)] bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--app-primary)]/40 hover:shadow-md"
    >
      <span className="flex w-full items-start justify-between gap-2">
        <span className="flex size-11 items-center justify-center rounded-xl bg-[var(--app-accent)]/10 text-[var(--app-accent)]">
          {Icon ? <Icon className="size-5" aria-hidden="true" /> : <LayoutGrid className="size-5" aria-hidden="true" />}
        </span>
        {countScreenId ? <CountBadge screenId={countScreenId} /> : null}
      </span>
      <span className="space-y-1">
        <span className="block text-base font-semibold text-[var(--app-text)]">{title}</span>
        {description ? <span className="block text-sm leading-snug text-slate-500">{description}</span> : null}
      </span>
      <span className="mt-auto flex items-center gap-1 pt-1 text-sm font-semibold text-[var(--app-accent)]">
        Open <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </button>
  );
}

function CountBadge({ screenId }: { screenId: string }) {
  const { count, atLeast } = useScreenCount(screenId);
  if (count === null) return null;
  return (
    <span className="rounded-full bg-[var(--app-accent)]/10 px-2.5 py-0.5 text-xs font-semibold text-[var(--app-accent)]">
      {count.toLocaleString() + (atLeast ? "+" : "")} open
    </span>
  );
}

export function SearchBar({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || "Search"}
        aria-label={placeholder || "Search"}
        className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-white pl-10 pr-3 text-sm shadow-sm outline-none focus:border-[var(--app-primary)] focus:ring-2 focus:ring-[var(--app-primary)]/20"
      />
    </div>
  );
}

export interface Column {
  name: string;
  label: string;
  type: string;
}

/** How a row looks as a card on phones (field names). */
export interface CardSpec {
  title: string | null;
  subtitle: string[];
  badge: string | null;
  meta: string | null;
}

function RowCard({ row, columns, card, onClick, action }: { row: Record<string, unknown>; columns: Column[]; card: CardSpec; onClick?: () => void; action?: ReactNode }) {
  const col = (name: string | null) => (name ? columns.find((c) => c.name === name) : undefined);
  const show = (name: string | null) => {
    const c = col(name);
    return c ? formatValue(row[c.name], c.type) : "";
  };
  const title = col(card.title);
  return (
    <div
      onClick={onClick}
      className={"flex items-center gap-3 px-4 py-3.5 " + (onClick ? "cursor-pointer active:bg-[var(--app-background)]" : "")}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-[var(--app-text)]">{title ? show(card.title) || "—" : ""}</p>
        {card.subtitle.map((name) => (
          <p key={name} className="truncate text-xs text-slate-500">
            {col(name)?.label}: {show(name) || "—"}
          </p>
        ))}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {card.meta ? <span className="text-sm font-semibold text-[var(--app-text)]">{show(card.meta)}</span> : null}
        {card.badge && show(card.badge) ? <StatusBadge value={row[card.badge]} /> : null}
        {action ? <div onClick={(e) => e.stopPropagation()}>{action}</div> : null}
      </div>
      {onClick ? <ChevronRight className="size-4 shrink-0 text-slate-300" aria-hidden="true" /> : null}
    </div>
  );
}

export function DataTable({
  title,
  columns,
  rows,
  loading,
  error,
  hasMore,
  onLoadMore,
  onRowClick,
  rowAction,
  card,
  total,
  emptyText,
  statusField,
  headerExtra,
}: {
  title: string;
  columns: Column[];
  rows: Record<string, unknown>[];
  loading?: boolean;
  error?: string | null;
  hasMore?: boolean;
  onLoadMore?: () => void;
  onRowClick?: (row: Record<string, unknown>) => void;
  rowAction?: (row: Record<string, unknown>) => ReactNode;
  /** Phones show each row as a card (desktop and tablet keep the table). */
  card?: CardSpec;
  /** All matching records in SAP (when SAP can count them). */
  total?: number | null;
  emptyText?: string;
  /** Column shown as a coloured status chip. */
  statusField?: string;
  headerExtra?: ReactNode;
}) {
  const phoneCard = card ?? { title: columns[0]?.name ?? null, subtitle: columns.slice(1, 3).map((c) => c.name), badge: statusField ?? null, meta: null };
  const countText =
    loading && rows.length === 0
      ? ""
      : typeof total === "number" && total > rows.length
        ? rows.length.toLocaleString() + " of " + total.toLocaleString()
        : (typeof total === "number" ? total : rows.length).toLocaleString() + (hasMore && typeof total !== "number" ? "+" : "") + " records";
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--app-border)] px-4 py-3">
        <span className="text-sm font-semibold text-[var(--app-text)]">{title}</span>
        {countText ? <span className="rounded-full bg-[var(--app-background)] px-2 py-0.5 text-xs font-medium text-slate-600">{countText}</span> : null}
        {headerExtra ? <div className="ml-auto flex items-center gap-2">{headerExtra}</div> : null}
      </div>
      {error ? (
        <div className="p-4"><StateMessage error={error} /></div>
      ) : loading && rows.length === 0 ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState text={emptyText || "No records found."} />
      ) : (
        <>
          <div className="divide-y divide-[var(--app-border)] md:hidden">
            {rows.map((row, i) => (
              <RowCard
                key={i}
                row={row}
                columns={columns}
                card={phoneCard}
                {...(onRowClick ? { onClick: () => onRowClick(row) } : {})}
                {...(rowAction ? { action: rowAction(row) } : {})}
              />
            ))}
          </div>
          <div className="hidden max-h-[65vh] overflow-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  {columns.map((c) => (
                    <th key={c.name} className={"whitespace-nowrap px-4 py-2.5 font-semibold " + (c.type === "number" || c.type === "currency" ? "text-right" : "")}>{c.label}</th>
                  ))}
                  {rowAction ? <th className="px-4 py-2.5" /> : null}
                  {onRowClick ? <th className="w-8" /> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {rows.map((row, i) => (
                  <tr
                    key={i}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={"transition-colors " + (onRowClick ? "cursor-pointer hover:bg-[var(--app-primary)]/5" : "")}
                  >
                    {columns.map((c, ci) => (
                      <td key={c.name} className={"px-4 py-3 " + (c.type === "number" || c.type === "currency" ? "text-right tabular-nums " : "") + (ci === 0 ? "font-medium text-[var(--app-text)]" : "text-slate-600")}>
                        {c.name === statusField ? <StatusBadge value={row[c.name]} /> : formatValue(row[c.name], c.type)}
                      </td>
                    ))}
                    {rowAction ? <td className="px-4 py-2 text-right" onClick={(e) => e.stopPropagation()}>{rowAction(row)}</td> : null}
                    {onRowClick ? <td className="pr-3 text-slate-300"><ChevronRight className="size-4" aria-hidden="true" /></td> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {hasMore && onLoadMore ? (
        <button type="button" onClick={onLoadMore} disabled={loading} className="w-full border-t border-[var(--app-border)] py-2.5 text-sm font-semibold text-[var(--app-primary)] hover:bg-[var(--app-background)] disabled:opacity-50">
          {loading ? "Loading…" : "Load more"}
        </button>
      ) : null}
    </Card>
  );
}

export function ObjectHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-[var(--app-primary)] to-[var(--app-brand)] px-6 py-5 text-white shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wider opacity-80">{subtitle}</p>
      <p className="mt-0.5 text-2xl font-bold">{title || "—"}</p>
      {children}
    </div>
  );
}

export function FieldView({ label, value, type }: { label: string; value: unknown; type?: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="min-h-9 rounded-lg bg-[var(--app-background)] px-3 py-2 text-sm font-medium text-[var(--app-text)]">{formatValue(value, type)}</p>
    </div>
  );
}

/** Centered dialog (create / edit / confirm). Closes on Escape and on the backdrop. */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px]" aria-label="Close" onClick={onClose} />
      <div className={"relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl " + (wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <div className="flex items-center gap-3 border-b border-[var(--app-border)] px-5 py-4">
          <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-[var(--app-background)]" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--app-border)] px-5 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

/** Side panel with a record's details (full screen on phones). */
export function Drawer({ open, title, subtitle, onClose, children, footer }: { open: boolean; title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Close" onClick={onClose} />
      <aside className="absolute inset-y-0 right-0 flex w-full flex-col bg-[var(--app-background)] shadow-2xl sm:max-w-2xl">
        <div className="flex items-start gap-3 border-b border-[var(--app-border)] bg-white px-5 py-4">
          <div className="min-w-0 flex-1">
            {subtitle ? <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{subtitle}</p> : null}
            <h2 className="truncate text-xl font-bold">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-[var(--app-background)]" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--app-border)] bg-white px-5 py-3">{footer}</div> : null}
      </aside>
    </div>
  );
}

async function scanBarcode(file: File): Promise<string | null> {
  const Detector = (window as unknown as { BarcodeDetector?: new () => { detect: (img: ImageBitmap) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
  if (!Detector) return null;
  const codes = await new Detector().detect(await createImageBitmap(file));
  return codes[0] ? codes[0].rawValue : null;
}

export function FieldInput({
  label,
  control,
  value,
  onChange,
  required,
  readOnly,
  help,
  maxLength,
  options,
  valuesFrom,
}: {
  label: string;
  control: string;
  value: unknown;
  onChange: (value: unknown) => void;
  required?: boolean;
  readOnly?: boolean;
  /** Help text under the input (from the SAP field description). */
  help?: string;
  maxLength?: number;
  /** Fixed choices for a dropdown. */
  options?: string[];
  /** Dropdown choices loaded live: the values that exist in SAP for this field. */
  valuesFrom?: { entity: string; field: string };
}) {
  const live = useFieldValues(control === "Dropdown" && !options ? valuesFrom?.entity : undefined, valuesFrom?.field);
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const base =
    "w-full rounded-xl border border-[var(--app-border)] bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-primary)] focus:ring-2 focus:ring-[var(--app-primary)]/20 disabled:bg-slate-100";
  const text = toInputValue(value, control);
  const choices = options || live;

  let input: ReactNode;
  if (control === "Switch" || control === "Checkbox") {
    input = (
      <input type="checkbox" checked={value === true} disabled={readOnly} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-[var(--app-primary)]" />
    );
  } else if (control === "Dropdown" && choices && choices.length && choices.length <= 200) {
    input = (
      <select value={text} disabled={readOnly} required={required} onChange={(e) => onChange(e.target.value)} className={base + " h-11"}>
        <option value="">Choose…</option>
        {text && !choices.includes(text) ? <option value={text}>{text}</option> : null}
        {choices.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    );
  } else if (control === "Textarea") {
    input = <textarea value={text} disabled={readOnly} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} rows={3} className={base + " py-2"} />;
  } else if (control === "Barcode Scanner" || control === "QR Scanner") {
    input = (
      <div className="flex gap-2">
        <input value={text} disabled={readOnly} onChange={(e) => onChange(e.target.value)} className={base + " h-11"} />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="shrink-0 rounded-[var(--app-radius)] bg-[var(--app-accent)] px-3 text-sm font-medium text-white"
        >
          Scan
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const code = await scanBarcode(file).catch(() => null);
            if (code) {
              setScanError(null);
              onChange(code);
            } else setScanError("No barcode detected (or scanning is not supported in this browser).");
          }}
        />
      </div>
    );
  } else {
    const type =
      control === "Number" || control === "Currency" ? "number" : control === "Date" ? "date" : control === "DateTime" ? "datetime-local" : "text";
    input = (
      <input
        type={type}
        value={text}
        disabled={readOnly}
        maxLength={type === "text" ? maxLength : undefined}
        step={control === "Currency" ? "0.01" : control === "Number" ? "any" : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={base + " h-11"}
      />
    );
  }

  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-slate-500">
        {label}
        {required ? <span className="text-red-600"> *</span> : null}
      </span>
      {input}
      {scanError ? <span className="text-xs text-red-600">{scanError}</span> : null}
      {help ? <span className="block text-[11px] text-slate-400">{help}</span> : null}
    </label>
  );
}

const VARIANTS: Record<string, string> = {
  primary: "bg-[var(--app-primary)] text-white shadow-sm hover:opacity-90",
  scan: "bg-[var(--app-accent)] text-white shadow-sm hover:opacity-90",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700",
  default: "border border-[var(--app-border)] bg-white text-[var(--app-text)] shadow-sm hover:bg-[var(--app-background)]",
};

export function ActionButton({
  children,
  onClick,
  variant = "primary",
  disabled,
  compact,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "default" | "danger" | "scan";
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={(compact ? "h-9 px-3.5 " : "h-11 w-full px-4 ") + "inline-flex items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition disabled:opacity-50 " + (VARIANTS[variant] || VARIANTS.primary)}
    >
      {children}
    </button>
  );
}

/**
 * Runs an SAP action: optional confirmation, then shows the SAP result (e.g. document number) or the error.
 */
export function ActionRunner({
  label,
  confirm,
  run,
  onDone,
  variant = "primary",
  compact,
  disabled,
}: {
  label: string;
  confirm?: string;
  run: () => Promise<{ message: string; resultValue: unknown; queued?: boolean }>;
  onDone?: () => void;
  variant?: "primary" | "default" | "danger" | "scan";
  compact?: boolean;
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string; queued?: boolean } | null>(null);

  const execute = async () => {
    setAsking(false);
    setBusy(true);
    setOutcome(null);
    try {
      const res = await run();
      const extra = res.resultValue !== null && res.resultValue !== undefined && res.resultValue !== "" ? " (" + String(res.resultValue) + ")" : "";
      setOutcome({ ok: true, text: (res.message || "Done") + extra, ...(res.queued ? { queued: true } : {}) });
      if (onDone && !res.queued) onDone();
    } catch (err) {
      setOutcome({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={compact ? "inline-flex flex-col items-end gap-1" : "space-y-2"}>
      {asking ? (
        <div className="space-y-2 rounded-[var(--app-radius)] border border-[var(--app-border)] bg-[var(--app-background)] p-3 text-left">
          <p className="text-sm">{confirm}</p>
          <div className="flex gap-2">
            <ActionButton compact variant={variant} onClick={execute}>Yes, continue</ActionButton>
            <ActionButton compact variant="default" onClick={() => setAsking(false)}>Cancel</ActionButton>
          </div>
        </div>
      ) : (
        <ActionButton compact={compact} variant={variant} disabled={busy || disabled} onClick={() => (confirm ? setAsking(true) : void execute())}>
          {busy ? "Working…" : label}
        </ActionButton>
      )}
      {outcome ? (
        <p className={"text-xs " + (outcome.queued ? "text-amber-700" : outcome.ok ? "text-emerald-700" : "text-red-700")}>{outcome.text}</p>
      ) : null}
    </div>
  );
}

/** Deletes the current record after a confirmation. */
export function DeleteButton({ label, run, onDeleted }: { label: string; run: () => Promise<void>; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await run();
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      {asking ? (
        <div className="space-y-2 rounded-[var(--app-radius)] border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-900">Delete this record in SAP? This can't be undone.</p>
          <div className="flex gap-2">
            <ActionButton compact variant="danger" disabled={busy} onClick={() => void remove()}>{busy ? "Deleting…" : "Delete"}</ActionButton>
            <ActionButton compact variant="default" onClick={() => setAsking(false)}>Cancel</ActionButton>
          </div>
        </div>
      ) : (
        <ActionButton compact variant="default" onClick={() => setAsking(true)}>{label}</ActionButton>
      )}
      {error ? <p className="text-xs text-red-700">{error}</p> : null}
    </div>
  );
}

/** Offline mode: shows the connection state and what is waiting to be sent to SAP. */
export function OfflineBanner() {
  const { items, online } = useOfflineQueue();
  const [open, setOpen] = useState(false);
  if (online && !items.length) return null;
  const failed = items.filter((i) => i.error);
  return (
    <div className={"border-b px-4 py-2 text-sm " + (failed.length ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-900")}>
      <button type="button" onClick={() => setOpen(!open)} className="w-full text-left">
        {!online ? "No connection. " : ""}
        {items.length ? items.length + (items.length === 1 ? " change is" : " changes are") + " waiting to be sent to SAP" + (failed.length ? " (" + failed.length + " failed)" : "") : "Changes you make are kept on this device until the connection is back."}
      </button>
      {open && items.length ? (
        <ul className="mt-2 space-y-1">
          {items.map((i) => (
            <li key={i.requestId} className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium">{i.label}</span>
              <span className="text-slate-500">{new Date(i.at).toLocaleTimeString()}</span>
              {i.error ? <span className="text-red-700">{i.error}</span> : null}
              {i.error ? <button type="button" className="underline" onClick={() => retryQueued(i.requestId)}>Retry</button> : null}
              <button type="button" className="underline" onClick={() => discardQueued(i.requestId)}>Discard</button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
