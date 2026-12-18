// Full pages used by the generated screens.
//   ManagePage  - one business object: search, status chips, table/cards, record panel with items and SAP actions,
//                 create and edit dialogs, delete (only what SAP and this app allow).
//   ProcessPage - work through a document's lines (e.g. receive a purchase order): enter values per line and post.
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { Pencil, Plus, RefreshCw, Send, Trash2 } from "lucide-react";

import {
  createRecord,
  deleteRecord,
  postLines,
  recordId,
  runAction,
  updateRecord,
  useChart,
  useEntityRecord,
  useItems,
  useScreenRows,
  type Row,
} from "../lib/api";
import { ENTITIES, type EntityKey } from "../lib/entities";
import { formatValue, toInputValue } from "../lib/format";
import {
  ActionButton,
  ActionRunner,
  Card,
  DataTable,
  Drawer,
  FieldInput,
  Modal,
  Notice,
  ObjectHeader,
  Screen,
  SearchBar,
  Spinner,
  StateMessage,
  StatusBadge,
  type CardSpec,
  type Column,
} from "./ui";

export interface FormField {
  name: string;
  label: string;
  control: string;
  required?: boolean;
  isKey?: boolean;
  help?: string;
  maxLength?: number;
  options?: string[];
  valuesFrom?: { entity: string; field: string };
}

type FieldInfo = { label: string; type: string };
const fieldsOf = (entity: EntityKey) => ENTITIES[entity].fields as unknown as Record<string, FieldInfo>;
const singular = (label: string) => label.replace(/ies$/, "y").replace(/(s|es)$/, "") || label;
const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** The record's fields that have a value, in the business object's order. */
function RecordFields({ entity, record, skip = [] }: { entity: EntityKey; record: Row; skip?: string[] }) {
  const fields = Object.entries(fieldsOf(entity)).filter(
    ([name]) => !skip.includes(name) && record[name] !== null && record[name] !== undefined && record[name] !== "" && typeof record[name] !== "object",
  );
  if (!fields.length) return <p className="text-sm text-slate-500">No details.</p>;
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {fields.map(([name, f]) => (
        <div key={name} className="min-w-0 border-b border-[var(--app-border)] pb-2">
          <dt className="text-xs font-medium text-slate-500">{f.label}</dt>
          <dd className="mt-0.5 break-words text-sm font-medium text-[var(--app-text)]">{formatValue(record[name], f.type)}</dd>
        </div>
      ))}
    </dl>
  );
}

function RecordForm({ fields, values, onChange, editing }: { fields: FormField[]; values: Row; onChange: (name: string, value: unknown) => void; editing: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {fields
        .filter((f) => !(editing && f.isKey))
        .map((f) => (
          <FieldInput
            key={f.name}
            label={f.label}
            control={f.control}
            value={values[f.name]}
            onChange={(v) => onChange(f.name, v)}
            {...(f.required ? { required: true } : {})}
            {...(f.help ? { help: f.help } : {})}
            {...(f.maxLength ? { maxLength: f.maxLength } : {})}
            {...(f.options ? { options: f.options } : {})}
            {...(f.valuesFrom ? { valuesFrom: f.valuesFrom } : {})}
          />
        ))}
    </div>
  );
}

/** Create or edit one record in a dialog. Editing loads the record and saves only what changed. */
function RecordDialog({
  entity,
  fields,
  editId,
  open,
  title,
  onClose,
  onSaved,
}: {
  entity: EntityKey;
  fields: FormField[];
  editId: string | null;
  open: boolean;
  title: string;
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const { record, loading, error } = useEntityRecord(entity, editId || undefined);
  const [values, setValues] = useState<Row>({});
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const editable = fields.filter((f) => !f.isKey);

  if (editId && record && loadedFor !== editId) {
    setLoadedFor(editId);
    setValues(Object.fromEntries(editable.map((f) => [f.name, toInputValue(record[f.name], f.control)])));
  }
  if (!editId && loadedFor !== "new") {
    setLoadedFor("new");
    setValues({});
  }

  const changed = editId && record ? Object.fromEntries(editable.filter((f) => values[f.name] !== toInputValue(record[f.name], f.control)).map((f) => [f.name, values[f.name]])) : values;
  const missing = fields.filter((f) => f.required && !(editId && f.isKey)).filter((f) => values[f.name] === undefined || values[f.name] === "" || values[f.name] === null);

  const save = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      if (editId) {
        await updateRecord(entity, editId, changed);
        onSaved("Changes saved in SAP.");
      } else {
        const res = await createRecord(entity, values);
        onSaved(res.queued ? "No connection - saved on this device, it will be sent automatically." : "Created in SAP.");
      }
      setLoadedFor(null);
    } catch (err) {
      setSaveError(message(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      wide={fields.length > 6}
      footer={
        <>
          <ActionButton compact variant="default" onClick={onClose}>Cancel</ActionButton>
          <ActionButton compact variant="primary" disabled={saving || (editId ? !record || !Object.keys(changed).length : false) || missing.length > 0} onClick={() => void save()}>
            {saving ? "Saving…" : editId ? "Save changes" : "Create"}
          </ActionButton>
        </>
      }
    >
      {editId && loading && !record ? <Spinner /> : null}
      <StateMessage error={error || saveError} />
      {!editId || record ? (
        <div className="mt-2">
          <RecordForm fields={fields} values={values} onChange={(name, v) => setValues((prev) => ({ ...prev, [name]: v }))} editing={!!editId} />
          {missing.length ? <p className="mt-3 text-xs text-slate-500">Required: {missing.map((f) => f.label).join(", ")}</p> : null}
        </div>
      ) : null}
    </Modal>
  );
}

function ConfirmDelete({ open, label, onClose, run }: { open: boolean; label: string; onClose: () => void; run: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      open={open}
      title={"Delete " + label + "?"}
      onClose={onClose}
      footer={
        <>
          <ActionButton compact variant="default" onClick={onClose}>Cancel</ActionButton>
          <ActionButton
            compact
            variant="danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await run();
              } catch (err) {
                setError(message(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Deleting…" : "Delete"}
          </ActionButton>
        </>
      }
    >
      <p className="text-sm text-slate-600">This deletes the record in SAP. It can't be undone.</p>
      <div className="mt-3"><StateMessage error={error} /></div>
    </Modal>
  );
}

export interface ManagePageProps {
  screenId: string;
  entity: EntityKey;
  title: string;
  description?: string;
  columns: Column[];
  card?: CardSpec;
  emptyText?: string;
  searchPlaceholder?: string;
  status?: { field: string; label: string; chartId: string } | null;
  form: FormField[];
  can: { create: boolean; edit: boolean; delete: boolean };
  items?: { title: string; columns: Column[] } | null;
  actions?: { id: string; label: string; confirm?: string }[];
  params?: Record<string, string>;
  /** Opens a separate screen for a row (instead of the record panel). */
  onOpen?: (row: Row) => void;
  /** Extra buttons in the page header. */
  extra?: ReactNode;
}

export function ManagePage(props: ManagePageProps) {
  const { screenId, entity, columns, status, can } = props;
  const label = ENTITIES[entity].label;
  const [search, setSearch] = useState("");
  const [statusValue, setStatusValue] = useState("");
  const [version, setVersion] = useState(0);
  const { rows, total, hasMore, loading, error, reload, loadMore } = useScreenRows(screenId, props.params || {}, search, statusValue);
  const chips = useChart(status ? status.chartId : null, version);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ mode: "create" | "edit"; id: string | null } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(() => {
    reload();
    setVersion((v) => v + 1);
  }, [reload]);

  const keyField = ENTITIES[entity].keys[0];
  const open = useMemo(() => (openId ? rows.find((r) => recordId(entity, r) === openId) || null : null), [openId, rows, entity]);
  const panel = useEntityRecord(entity, openId || undefined);
  // The panel shows the full record once it is loaded (the row until then).
  const record = (panel.record && recordId(entity, panel.record) === openId ? panel.record : null) || open;
  const items = useItems(screenId, props.items && openId ? openId : null);
  const editable = props.form.some((f) => !f.isKey);

  const rowAction = (row: Row) => {
    const id = recordId(entity, row);
    if (!(can.edit && editable) && !can.delete) return null;
    return (
      <span className="inline-flex gap-1">
        {can.edit && editable ? (
          <button type="button" onClick={() => setDialog({ mode: "edit", id })} className="rounded-lg p-2 text-slate-500 hover:bg-[var(--app-background)] hover:text-[var(--app-primary)]" title="Edit" aria-label="Edit">
            <Pencil className="size-4" />
          </button>
        ) : null}
        {can.delete ? (
          <button type="button" onClick={() => setDeleting(id)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Delete" aria-label="Delete">
            <Trash2 className="size-4" />
          </button>
        ) : null}
      </span>
    );
  };

  const totalAll = chips.points ? chips.points.reduce((n, p) => n + p.value, 0) : null;

  return (
    <Screen
      title={props.title}
      {...(props.description ? { description: props.description } : {})}
      actions={
        <>
          {props.extra}
          <ActionButton compact variant="default" onClick={refresh}>
            <RefreshCw className="size-4" aria-hidden="true" /> Refresh
          </ActionButton>
          {can.create ? (
            <ActionButton compact variant="primary" onClick={() => setDialog({ mode: "create", id: null })}>
              <Plus className="size-4" aria-hidden="true" /> New {singular(label).toLowerCase()}
            </ActionButton>
          ) : null}
        </>
      }
    >
      {notice ? <Notice tone="success" onClose={() => setNotice(null)}>{notice}</Notice> : null}

      {status && chips.points && chips.points.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={status.label}>
          {[{ label: "All", value: "", count: totalAll }, ...chips.points.filter((p) => p.label !== "Other").map((p) => ({ label: p.label, value: p.label === "—" ? "" : p.label, count: p.value }))].map((chip) => (
            <button
              key={chip.label}
              type="button"
              role="tab"
              aria-selected={statusValue === chip.value && (chip.label === "All" || chip.value !== "")}
              onClick={() => setStatusValue(chip.value)}
              className={
                "flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition " +
                (statusValue === chip.value && (chip.label === "All" || chip.value !== "")
                  ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-white"
                  : "border-[var(--app-border)] bg-white text-slate-600 hover:border-[var(--app-primary)]/40")
              }
            >
              {chip.label}
              {chip.count !== null ? <span className="rounded-full bg-black/10 px-1.5 text-xs tabular-nums">{chip.count.toLocaleString()}</span> : null}
            </button>
          ))}
        </div>
      ) : null}

      <SearchBar value={search} onChange={setSearch} placeholder={props.searchPlaceholder || "Search " + label.toLowerCase() + "…"} />

      <DataTable
        title={label}
        columns={columns}
        rows={rows}
        total={total}
        loading={loading}
        error={error}
        hasMore={hasMore}
        onLoadMore={loadMore}
        onRowClick={(row) => (props.onOpen ? props.onOpen(row) : setOpenId(recordId(entity, row)))}
        {...(props.card ? { card: props.card } : {})}
        {...(props.emptyText ? { emptyText: props.emptyText } : {})}
        {...(status ? { statusField: status.field } : {})}
        rowAction={(can.edit && editable) || can.delete ? rowAction : undefined}
      />

      <Drawer
        open={!!openId}
        title={record && keyField ? formatValue(record[keyField]) : label}
        subtitle={singular(label)}
        onClose={() => setOpenId(null)}
        footer={
          openId ? (
            <>
              {can.delete ? (
                <ActionButton compact variant="default" onClick={() => setDeleting(openId)}>
                  <Trash2 className="size-4" aria-hidden="true" /> Delete
                </ActionButton>
              ) : null}
              {can.edit && editable ? (
                <ActionButton compact variant="primary" onClick={() => setDialog({ mode: "edit", id: openId })}>
                  <Pencil className="size-4" aria-hidden="true" /> Edit
                </ActionButton>
              ) : null}
            </>
          ) : null
        }
      >
        {status && record ? <StatusBadge value={record[status.field]} /> : null}
        <StateMessage loading={panel.loading && !record} error={panel.error} />
        {props.actions && props.actions.length && record ? (
          <Card className="space-y-2 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Actions</p>
            <div className="flex flex-wrap gap-2">
              {props.actions.map((a) => (
                <ActionRunner
                  key={a.id}
                  label={a.label}
                  compact
                  {...(a.confirm ? { confirm: a.confirm } : {})}
                  run={() => runAction(a.id, { record }, a.label)}
                  onDone={() => {
                    panel.reload();
                    refresh();
                  }}
                />
              ))}
            </div>
          </Card>
        ) : null}
        {record ? (
          <Card className="p-4">
            <RecordFields entity={entity} record={record} />
          </Card>
        ) : null}
        {props.items ? (
          <DataTable
            title={props.items.title}
            columns={props.items.columns}
            rows={items.rows}
            loading={items.loading}
            error={items.error}
            emptyText="No items."
          />
        ) : null}
      </Drawer>

      <RecordDialog
        entity={entity}
        fields={props.form}
        editId={dialog && dialog.mode === "edit" ? dialog.id : null}
        open={!!dialog}
        title={dialog && dialog.mode === "edit" ? "Edit " + singular(label).toLowerCase() : "New " + singular(label).toLowerCase()}
        onClose={() => setDialog(null)}
        onSaved={(text) => {
          setDialog(null);
          setNotice(text);
          if (openId) panel.reload();
          refresh();
        }}
      />

      <ConfirmDelete
        open={!!deleting}
        label={singular(label).toLowerCase()}
        onClose={() => setDeleting(null)}
        run={async () => {
          if (!deleting) return;
          await deleteRecord(entity, deleting);
          if (openId === deleting) setOpenId(null);
          setDeleting(null);
          setNotice("Deleted in SAP.");
          refresh();
        }}
      />
    </Screen>
  );
}

export interface LineInputSpec {
  name: string;
  label: string;
  type: "number" | "text" | "date";
  startsFrom?: string;
  required: boolean;
}

export interface ProcessPageProps {
  screenId: string;
  entity: EntityKey;
  lineEntity: EntityKey;
  title: string;
  description?: string;
  header: Column[];
  columns: Column[];
  inputs: LineInputSpec[];
  post: { label: string; enabled: boolean };
}

/** Header of a document plus its lines: users enter values per line, tick the lines that are ready and post them. */
export function ProcessPage(props: ProcessPageProps) {
  const { id } = useParams();
  const { screenId, entity, lineEntity, inputs } = props;
  const head = useEntityRecord(entity, id);
  const lines = useItems(screenId, id);
  const [entered, setEntered] = useState<Record<string, Row>>({});
  const [skipped, setSkipped] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState(false);
  const [posting, setPosting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const keyField = ENTITIES[entity].keys[0];

  const valueOf = (lineId: string, row: Row, input: LineInputSpec): string => {
    const own = entered[lineId] ? entered[lineId][input.name] : undefined;
    if (own !== undefined) return String(own);
    if (!input.startsFrom) return "";
    return toInputValue(row[input.startsFrom], input.type === "date" ? "Date" : "Text");
  };
  const setValue = (lineId: string, name: string, value: string) => setEntered((prev) => ({ ...prev, [lineId]: { ...(prev[lineId] || {}), [name]: value } }));

  const work = lines.rows.map((row) => {
    const lineId = recordId(lineEntity, row);
    const values = Object.fromEntries(inputs.map((i) => [i.name, valueOf(lineId, row, i)]));
    const missing = inputs.filter((i) => i.required && !String(values[i.name] || "").trim());
    const bad = inputs.filter((i) => i.type === "number" && String(values[i.name] || "").trim() && !Number.isFinite(Number(values[i.name])));
    return { row, lineId, values, ok: !missing.length && !bad.length, include: !skipped[lineId] };
  });
  const chosen = work.filter((w) => w.include);
  const blocked = chosen.filter((w) => !w.ok);

  const post = async () => {
    if (!id) return;
    setPosting(true);
    setResult(null);
    try {
      const res = await postLines(screenId, id, chosen.map((w) => ({ lineId: w.lineId, inputs: w.values })), props.post.label);
      const extra = res.resultValue !== null && res.resultValue !== undefined && res.resultValue !== "" ? " (" + String(res.resultValue) + ")" : "";
      setResult({ ok: true, text: (res.message || "Posted") + extra });
      setEntered({});
      setSkipped({});
      if (!res.queued) {
        lines.reload();
        head.reload();
      }
    } catch (err) {
      setResult({ ok: false, text: message(err) });
    } finally {
      setPosting(false);
      setConfirming(false);
    }
  };

  return (
    <Screen title={props.title} {...(props.description ? { description: props.description } : {})}>
      <StateMessage loading={head.loading && !head.record} error={head.error} />
      {head.record ? (
        <ObjectHeader title={keyField ? formatValue(head.record[keyField]) : ""} subtitle={ENTITIES[entity].label}>
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
            {props.header
              .filter((c) => c.name !== keyField)
              .map((c) => (
                <div key={c.name} className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wide opacity-75">{c.label}</p>
                  <p className="truncate font-semibold">{formatValue(head.record ? head.record[c.name] : null, c.type)}</p>
                </div>
              ))}
          </div>
        </ObjectHeader>
      ) : null}

      {result ? <Notice tone={result.ok ? "success" : "warning"} onClose={() => setResult(null)}>{result.text}</Notice> : null}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--app-border)] px-4 py-3">
          <span className="text-sm font-semibold">{ENTITIES[lineEntity].label}</span>
          <span className="rounded-full bg-[var(--app-background)] px-2 py-0.5 text-xs font-medium text-slate-600">{lines.rows.length} lines</span>
          <button type="button" onClick={lines.reload} className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-[var(--app-background)]" title="Reload" aria-label="Reload lines">
            <RefreshCw className="size-4" />
          </button>
        </div>
        {lines.error ? (
          <div className="p-4"><StateMessage error={lines.error} /></div>
        ) : lines.loading && !lines.rows.length ? (
          <Spinner />
        ) : !lines.rows.length ? (
          <p className="p-8 text-center text-sm text-slate-500">No lines to process.</p>
        ) : (
          <div className="divide-y divide-[var(--app-border)]">
            {work.map((w) => (
              <div key={w.lineId} className={"grid gap-3 px-4 py-4 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center " + (w.include ? "" : "opacity-50")}>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={w.include}
                    onChange={(e) => setSkipped((prev) => ({ ...prev, [w.lineId]: !e.target.checked }))}
                    className="size-5 accent-[var(--app-primary)]"
                    aria-label="Include this line"
                  />
                </label>
                <div className="grid min-w-0 grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3 lg:grid-cols-4">
                  {props.columns.map((c, i) => (
                    <div key={c.name} className="min-w-0">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{c.label}</p>
                      <p className={"truncate text-sm " + (i === 0 ? "font-semibold text-[var(--app-text)]" : "text-slate-600")}>{formatValue(w.row[c.name], c.type)}</p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 md:justify-end">
                  {inputs.map((i) => (
                    <label key={i.name} className="block w-full space-y-1 sm:w-36">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {i.label}
                        {i.required ? <span className="text-red-600"> *</span> : null}
                      </span>
                      <input
                        type={i.type === "number" ? "number" : i.type === "date" ? "date" : "text"}
                        step={i.type === "number" ? "any" : undefined}
                        value={w.values[i.name] as string}
                        disabled={!w.include}
                        onChange={(e) => setValue(w.lineId, i.name, e.target.value)}
                        className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--app-primary)] focus:ring-2 focus:ring-[var(--app-primary)]/20"
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="sticky bottom-16 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--app-border)] bg-white/95 px-4 py-3 shadow-lg backdrop-blur md:bottom-4">
        <p className="min-w-0 flex-1 text-sm text-slate-600">
          {props.post.enabled
            ? chosen.length + " of " + work.length + " lines selected" + (blocked.length ? " · " + blocked.length + " need a value" : "")
            : "Posting isn't available yet: MyBTP AI has no SAP API connected that can record this."}
        </p>
        <ActionButton compact variant="primary" disabled={!props.post.enabled || posting || !chosen.length || blocked.length > 0} onClick={() => setConfirming(true)}>
          <Send className="size-4" aria-hidden="true" /> {posting ? "Posting…" : props.post.label}
        </ActionButton>
      </div>

      <Modal
        open={confirming}
        title={props.post.label}
        onClose={() => setConfirming(false)}
        footer={
          <>
            <ActionButton compact variant="default" onClick={() => setConfirming(false)}>Cancel</ActionButton>
            <ActionButton compact variant="primary" disabled={posting} onClick={() => void post()}>
              {posting ? "Posting…" : "Post " + chosen.length + " line" + (chosen.length === 1 ? "" : "s")}
            </ActionButton>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          {props.post.label} for {head.record && keyField ? formatValue(head.record[keyField]) : "this document"} with {chosen.length} line
          {chosen.length === 1 ? "" : "s"}. This changes data in SAP.
        </p>
        <ul className="mt-3 space-y-1 text-sm">
          {chosen.slice(0, 8).map((w) => (
            <li key={w.lineId} className="flex justify-between gap-3 rounded-lg bg-[var(--app-background)] px-3 py-1.5">
              <span className="truncate">{props.columns[0] ? formatValue(w.row[props.columns[0].name], props.columns[0].type) : w.lineId}</span>
              <span className="shrink-0 font-medium">{inputs.map((i) => (w.values[i.name] ? i.label + ": " + w.values[i.name] : "")).filter(Boolean).join(" · ")}</span>
            </li>
          ))}
          {chosen.length > 8 ? <li className="text-xs text-slate-500">and {chosen.length - 8} more</li> : null}
        </ul>
      </Modal>
    </Screen>
  );
}
