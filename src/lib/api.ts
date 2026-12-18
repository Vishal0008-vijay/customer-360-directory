// Data access for screens. All requests go to this app's backend (/api/*),
// which calls SAP through MyBTP AI. No SAP credentials are ever in the browser.
import { useCallback, useEffect, useState } from "react";

import { OFFLINE } from "./app-config";
import { ENTITIES, type EntityKey } from "./entities";

export type Row = Record<string, unknown>;

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: "same-origin", ...init });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401 && !url.startsWith("/api/auth/")) {
    window.dispatchEvent(new Event("app:signed-out"));
  }
  if (!res.ok) throw new ApiError(body.error || res.statusText || "Request failed", res.status);
  return body as T;
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Encodes a record's key fields into a URL-safe id for detail routes. */
export function recordId(entity: EntityKey, row: Row): string {
  const key: Row = {};
  for (const name of ENTITIES[entity].keys) key[name] = row[name];
  return toBase64Url(JSON.stringify(key));
}

/** "?A=1&B=2" for the given row fields (used to open child screens). */
export function paramsFrom(row: Row | null | undefined, names: string[]): string {
  const search = new URLSearchParams();
  for (const name of names) {
    const value = row ? row[name] : undefined;
    if (value !== undefined && value !== null && value !== "") search.set(name, String(value));
  }
  const text = search.toString();
  return text ? "?" + text : "";
}

/** Waits until the user stops typing. */
export function useDebounced<T>(value: T, ms = 350): T {
  const [current, setCurrent] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setCurrent(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return current;
}

/**
 * Rows of a list screen. The server applies the screen's filters, the search, field selection and paging, and
 * returns the total number of matching records when SAP can count them.
 */
export function useScreenRows(screenId: string, params: Record<string, string> = {}, search = "", status = "") {
  const [rows, setRows] = useState<Row[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [searched, setSearched] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const paramKey = JSON.stringify(params);
  const term = useDebounced(search.trim());

  const load = useCallback(
    (skip: number) => {
      setLoading(true);
      setError(null);
      const query = new URLSearchParams(JSON.parse(paramKey) as Record<string, string>);
      query.set("skip", String(skip));
      if (term) query.set("search", term);
      if (status) query.set("status", status);
      request<{ rows: Row[]; hasMore: boolean; total: number | null; searched: boolean }>("/api/screens/" + screenId + "/rows?" + query.toString())
        .then((data) => {
          setRows((prev) => (skip === 0 ? data.rows : prev.concat(data.rows)));
          setHasMore(data.hasMore);
          setSearched(data.searched);
          if (skip === 0) setTotal(data.total);
        })
        .catch((err: Error) => setError(err.message))
        .finally(() => setLoading(false));
    },
    [screenId, paramKey, term, status],
  );

  const reload = useCallback(() => load(0), [load]);
  useEffect(reload, [reload]);
  // When SAP can't search, the loaded rows are filtered here.
  const visible = term && !searched ? rows.filter((row) => matchesSearch(row, term)) : rows;
  return { rows: visible, hasMore, total: term && !searched ? null : total, loading, error, reload, loadMore: () => load(rows.length) };
}

/** Number of records of a list screen (count tiles). */
export function useScreenCount(screenId: string) {
  const [state, setState] = useState<{ count: number | null; atLeast: boolean; error: string | null }>({ count: null, atLeast: false, error: null });
  useEffect(() => {
    request<{ count: number; atLeast: boolean }>("/api/screens/" + screenId + "/count")
      .then((d) => setState({ count: d.count, atLeast: d.atLeast, error: null }))
      .catch((err: Error) => setState({ count: null, atLeast: false, error: err.message }));
  }, [screenId]);
  return state;
}

export interface ChartPoint {
  label: string;
  value: number;
}

export function useChart(chartId: string | null, version = 0) {
  const [state, setState] = useState<{ points: ChartPoint[] | null; partial: boolean; error: string | null }>({ points: null, partial: false, error: null });
  useEffect(() => {
    if (!chartId) return;
    request<{ points: ChartPoint[]; partial: boolean }>("/api/charts/" + encodeURIComponent(chartId))
      .then((d) => setState({ points: d.points, partial: d.partial, error: null }))
      .catch((err: Error) => setState({ points: null, partial: false, error: err.message }));
  }, [chartId, version]);
  return state;
}

/** Child records of one record (record panel items, lines to process). */
export function useItems(screenId: string, id: string | null | undefined) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!id) {
      setRows([]);
      return;
    }
    setLoading(true);
    setError(null);
    request<{ rows: Row[] }>("/api/screens/" + screenId + "/items?key=" + encodeURIComponent(id))
      .then((d) => setRows(d.rows))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [screenId, id, version]);
  return { rows, loading, error, reload: () => setVersion((v) => v + 1) };
}

/** Values that exist in SAP for a field (dropdown choices). */
export function useFieldValues(entity: string | undefined, field: string | undefined) {
  const [values, setValues] = useState<string[] | null>(null);
  useEffect(() => {
    if (!entity || !field) return;
    request<{ values: string[] }>("/api/data/" + entity + "/values?field=" + encodeURIComponent(field))
      .then((d) => setValues(d.values))
      .catch(() => setValues([]));
  }, [entity, field]);
  return values;
}

export function useEntityRecord(entity: EntityKey, id: string | undefined) {
  const [record, setRecord] = useState<Row | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    request<{ row: Row }>("/api/data/" + entity + "/record?key=" + encodeURIComponent(id))
      .then((data) => setRecord(data.row))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [entity, id, version]);

  return { record, loading, error, reload: () => setVersion((v) => v + 1) };
}

export async function updateRecord(entity: EntityKey, id: string, values: Row): Promise<void> {
  await request("/api/data/" + entity + "/record?key=" + encodeURIComponent(id), jsonInit("PATCH", { values }));
}

export async function deleteRecord(entity: EntityKey, id: string): Promise<void> {
  await request("/api/data/" + entity + "/record?key=" + encodeURIComponent(id), { method: "DELETE" });
}

// --- offline queue --------------------------------------------------------------------
// With offline mode on, creates and SAP actions made without a connection are kept on this device and sent when
// the connection is back. Each carries a request id, so the server never runs one twice.
export interface Queued {
  requestId: string;
  url: string;
  body: Row;
  label: string;
  at: number;
  error?: string;
}

const QUEUE_KEY = "app-offline-queue";

export function queuedRequests(): Queued[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveQueue(items: Queued[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("app:queue-changed"));
}

function newRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}

/** Sends a write; without a connection (offline mode) it is queued instead. */
async function send<T>(url: string, body: Row, label: string): Promise<T | { queued: true }> {
  const requestId = newRequestId();
  try {
    return await request<T>(url, jsonInit("POST", { ...body, requestId }));
  } catch (err) {
    // ApiError = the server answered (e.g. SAP refused): never queue those.
    if (!OFFLINE || err instanceof ApiError) throw err;
    saveQueue(queuedRequests().concat({ requestId, url, body, label, at: Date.now() }));
    return { queued: true };
  }
}

let flushing = false;
/** Sends what was queued, oldest first. Stops at the first network failure; SAP refusals stay listed with the error. */
export async function flushQueue(): Promise<void> {
  if (flushing) return;
  flushing = true;
  try {
    for (const item of queuedRequests()) {
      if (item.error) continue;
      try {
        await request(item.url, jsonInit("POST", { ...item.body, requestId: item.requestId }));
        saveQueue(queuedRequests().filter((q) => q.requestId !== item.requestId));
      } catch (err) {
        if (!(err instanceof ApiError)) break;
        saveQueue(queuedRequests().map((q) => (q.requestId === item.requestId ? { ...q, error: err.message } : q)));
      }
    }
  } finally {
    flushing = false;
  }
}

export function discardQueued(requestId: string) {
  saveQueue(queuedRequests().filter((q) => q.requestId !== requestId));
}

export function retryQueued(requestId: string) {
  saveQueue(queuedRequests().map((q) => (q.requestId === requestId ? { ...q, error: undefined } : q)));
  void flushQueue();
}

/** Queue state for the offline banner; flushes when the connection comes back. */
export function useOfflineQueue() {
  const [items, setItems] = useState<Queued[]>(() => (OFFLINE ? queuedRequests() : []));
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    if (!OFFLINE) return;
    const changed = () => setItems(queuedRequests());
    const up = () => {
      setOnline(true);
      void flushQueue();
    };
    const down = () => setOnline(false);
    window.addEventListener("app:queue-changed", changed);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    const timer = setInterval(() => {
      if (navigator.onLine && queuedRequests().some((q) => !q.error)) void flushQueue();
    }, 30000);
    void flushQueue();
    return () => {
      window.removeEventListener("app:queue-changed", changed);
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
      clearInterval(timer);
    };
  }, []);
  return { items, online };
}

export async function createRecord(entity: EntityKey, values: Row): Promise<{ row: Row | null; queued?: boolean }> {
  const res = await send<{ row: Row | null }>("/api/data/" + entity, { values }, "New " + ENTITIES[entity].label);
  return "queued" in res ? { row: null, queued: true } : res;
}

export interface ActionResult {
  ok: boolean;
  message: string;
  result: Row | null;
  resultValue: unknown;
  queued?: boolean;
}

/** Runs an SAP action (bound action / function import) through the backend. */
export async function runAction(
  actionId: string,
  values: { record?: Row | null; form?: Row; params?: Record<string, string> },
  label = "SAP action",
): Promise<ActionResult> {
  const res = await send<ActionResult>("/api/actions/" + actionId, values as Row, label);
  if ("queued" in res) {
    return { ok: true, queued: true, message: "No connection - saved on this device, it will be sent automatically", result: null, resultValue: null };
  }
  return res;
}

/** Posts the lines a user worked through (e.g. received quantities) to SAP. */
export async function postLines(
  screenId: string,
  id: string,
  lines: { lineId: string; inputs: Row }[],
  label: string,
): Promise<ActionResult> {
  const res = await send<ActionResult>("/api/process/" + screenId + "/post?key=" + encodeURIComponent(id), { lines } as Row, label);
  if ("queued" in res) {
    return { ok: true, queued: true, message: "No connection - saved on this device, it will be sent automatically", result: null, resultValue: null };
  }
  return res;
}

export function matchesSearch(row: Row, search: string): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return Object.values(row).some((v) => v !== null && typeof v !== "object" && String(v).toLowerCase().includes(q));
}
