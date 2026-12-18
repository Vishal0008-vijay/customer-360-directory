// Backend for this app: user sign-in, app context, and SAP data/actions through MyBTP AI.
// Every /api route except health and sign-in requires a signed-in user.
import fs from "node:fs";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";

import {
  appConfig,
  extractRows,
  invoke,
  isConfigured,
  MyBtpError,
  verifyHubUser,
  type ActionConfig,
  type EntityConfig,
  type FieldConfig,
  type PostMapping,
  type ValueSource,
} from "./mybtp.ts";
import { clearSession, initSessionSecret, readSession, writeSession, type Session } from "./session.ts";

if (fs.existsSync(".env")) process.loadEnvFile(".env");
initSessionSecret();

const app = express();
app.use(express.json({ limit: "1mb" }));

const entities = new Map(appConfig.entities.map((e) => [e.key, e]));
const queries = new Map(appConfig.queries.map((q) => [q.screenId, q]));
const actions = new Map(appConfig.actions.map((a) => [a.id, a]));
const panels = new Map((appConfig.panels || []).map((p) => [p.screenId, p]));
const processes = new Map((appConfig.processes || []).map((p) => [p.screenId, p]));

function entityByKey(key: string): EntityConfig {
  const entity = entities.get(key);
  if (!entity) throw new MyBtpError("Unknown data source " + key, 404);
  return entity;
}

const NUMERIC = /^Edm\.(Int16|Int32|Int64|Byte|SByte|Decimal|Double|Single)$/i;

/** Reads SAP and browser date values: "/Date(ms)/", ISO date-times and plain "YYYY-MM-DD" dates. */
function toDate(value: unknown): Date | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const v2 = /^\/Date\((-?\d+)(?:[+-]\d+)?\)\/$/.exec(text);
  const date = v2 ? new Date(Number(v2[1])) : /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(text + "T00:00:00Z") : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** v4 has no Edm.DateTime / Edm.Time; old metadata or builder defaults are mapped to the v4 types. */
function edm(type: string, odata: "v2" | "v4"): string {
  const t = type.toLowerCase();
  if (odata === "v4" && t === "edm.datetime") return "edm.datetimeoffset";
  if (odata === "v4" && t === "edm.time") return "edm.timeofday";
  if (odata === "v2" && t === "edm.date") return "edm.datetime";
  if (odata === "v2" && t === "edm.timeofday") return "edm.time";
  return t;
}

/**
 * OData literal for a filter or key value, in the API's OData version. Values are validated, so a value can never
 * change the shape of the query.
 */
function literal(type: string, value: unknown, odata: "v2" | "v4" = "v4"): string {
  const t = edm(type, odata);
  const text = String(value ?? "").trim();
  const bad = () => new MyBtpError("Invalid value for a " + type.replace(/^Edm\./i, "") + " field: " + text.slice(0, 40), 400);
  if (NUMERIC.test(type)) {
    if (!/^-?\d+(\.\d+)?$/.test(text)) throw bad();
    if (odata === "v2") {
      if (t === "edm.decimal") return text + "M";
      if (t === "edm.int64") return text + "L";
      if (t === "edm.double") return text + "d";
      if (t === "edm.single") return text + "f";
    }
    return text;
  }
  if (t === "edm.boolean") {
    if (text !== "true" && text !== "false") throw bad();
    return text;
  }
  if (t === "edm.guid") {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text)) throw bad();
    return odata === "v2" ? "guid'" + text + "'" : text;
  }
  if (t === "edm.date" || t === "edm.datetime" || t === "edm.datetimeoffset") {
    const date = toDate(value);
    if (!date) throw bad();
    const iso = date.toISOString();
    if (t === "edm.date") return iso.slice(0, 10);
    if (t === "edm.datetime") return "datetime'" + iso.slice(0, 19) + "'";
    return odata === "v2" ? "datetimeoffset'" + iso.slice(0, 19) + "Z'" : iso.slice(0, 19) + "Z";
  }
  if (t === "edm.timeofday" || t === "edm.time") {
    const m = /^(\d{2}):(\d{2})(?::(\d{2}))?/.exec(text);
    if (!m) throw bad();
    return t === "edm.time" ? "time'PT" + m[1] + "H" + m[2] + "M" + (m[3] || "00") + "S'" : m[1] + ":" + m[2] + ":" + (m[3] || "00");
  }
  return "'" + text.replace(/'/g, "''") + "'";
}

/** Converts a value typed in the app to what SAP expects in a create/update payload. */
function toSapValue(field: FieldConfig, value: unknown, odata: "v2" | "v4"): unknown {
  const t = edm(field.type, odata);
  const label = field.label || field.name;
  if (value === null || (value === "" && t !== "edm.string")) return null;
  const number = () => {
    const n = Number(value);
    if (!Number.isFinite(n)) throw new MyBtpError(label + " must be a number", 400);
    return n;
  };
  if (/^edm\.(int16|int32|byte|sbyte)$/.test(t)) return Math.trunc(number());
  if (t === "edm.int64" || t === "edm.decimal") return odata === "v2" ? String(number()) : number();
  if (t === "edm.double" || t === "edm.single") return number();
  if (t === "edm.boolean") return value === true || value === "true";
  if (t === "edm.date" || t === "edm.datetime" || t === "edm.datetimeoffset") {
    const date = toDate(value);
    if (!date) throw new MyBtpError(label + " must be a date", 400);
    if (t === "edm.date") return date.toISOString().slice(0, 10);
    return odata === "v2" ? "/Date(" + date.getTime() + ")/" : date.toISOString();
  }
  if (t === "edm.timeofday" || t === "edm.time") {
    const m = /^(\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(value));
    if (!m) throw new MyBtpError(label + " must be a time (HH:MM)", 400);
    return t === "edm.time" ? "PT" + m[1] + "H" + m[2] + "M" + (m[3] || "00") + "S" : m[1] + ":" + m[2] + ":" + (m[3] || "00");
  }
  const text = String(value);
  if (field.maxLength && text.length > field.maxLength) throw new MyBtpError(label + " can have at most " + field.maxLength + " characters", 400);
  return text;
}

/** Key field values from the encoded id the browser holds. */
function decodeKey(id: unknown): Record<string, unknown> {
  try {
    const key = JSON.parse(Buffer.from(String(id || ""), "base64url").toString("utf8"));
    if (key && typeof key === "object" && !Array.isArray(key)) return key;
  } catch {
    // handled below
  }
  throw new MyBtpError("Invalid record id", 400);
}

/** [field, literal] pairs of a record's key, from the encoded id the browser holds. */
function keyParts(entity: EntityConfig, id: unknown): [string, string][] {
  const key = decodeKey(id);
  if (!entity.keys.length) throw new MyBtpError("This data has no key fields", 400);
  return entity.keys
    .map((name) => {
      const field = entity.fields.find((f) => f.name === name);
      if (key[name] === undefined || key[name] === null || key[name] === "") throw new MyBtpError("Invalid record id", 400);
      return [name, literal(field ? field.type : "Edm.String", key[name], entity.odata)] as [string, string];
    });
}

/** "Key1='A',Key2=10" (path to one record). */
const keyPredicate = (entity: EntityConfig, id: unknown) => keyParts(entity, id).map(([n, v]) => n + "=" + v).join(",");
/** "Key1 eq 'A' and Key2 eq 10" (filter for one record). */
const keyFilter = (entity: EntityConfig, id: unknown) => keyParts(entity, id).map(([n, v]) => n + " eq " + v).join(" and ");
/** Path predicate of a record SAP returned (its key fields). */
const rowPredicate = (entity: EntityConfig, row: Record<string, unknown>) =>
  entity.keys.map((name) => name + "=" + literal(fieldType(entity, name), row[name], entity.odata)).join(",");
const fieldType = (entity: EntityConfig, name: string) => {
  const field = entity.fields.find((f) => f.name === name);
  return field ? field.type : "Edm.String";
};

function defaultContext(): Record<string, string> {
  return Object.fromEntries(appConfig.contextVars.map((v) => [v.name, v.defaultValue || ""]));
}

function missingContext(session: Session): string[] {
  return appConfig.contextVars.filter((v) => v.required && !session.context[v.name]).map((v) => v.name);
}

// --- auth ------------------------------------------------------------------
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, mybtpConfigured: isConfigured() });
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    let user = { name: "Guest", email: "" };
    if (appConfig.signIn === "mybtp") {
      const email = String(req.body?.email || "").trim();
      const password = String(req.body?.password || "");
      if (!email || !password) throw new MyBtpError("Enter your email and password", 400);
      user = await verifyHubUser(email, password);
    }
    const session = { user, context: defaultContext() };
    writeSession(res, session);
    res.json({ user, context: session.context });
  } catch (err) {
    next(err);
  }
});

app.post("/api/auth/logout", (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

app.get("/api/auth/me", (req, res) => {
  const session = readSession(req);
  res.json({
    signIn: appConfig.signIn,
    contextVars: appConfig.contextVars,
    user: session ? session.user : null,
    context: session ? session.context : {},
    missingContext: session ? missingContext(session) : [],
  });
});

/** Everything below requires a signed-in user. */
function requireSession(req: Request, res: Response, next: NextFunction) {
  const session = readSession(req);
  if (!session) {
    res.status(401).json({ error: "Please sign in", code: "SIGN_IN_REQUIRED" });
    return;
  }
  (req as Request & { session: Session }).session = session;
  next();
}
const sessionOf = (req: Request) => (req as Request & { session: Session }).session;

app.put("/api/auth/context", requireSession, (req, res, next) => {
  try {
    const session = sessionOf(req);
    const context = { ...session.context };
    for (const v of appConfig.contextVars) {
      if (req.body?.[v.name] === undefined) continue;
      const value = String(req.body[v.name]).trim().slice(0, 100);
      if (!v.source && v.options.length && value && !v.options.includes(value)) throw new MyBtpError(v.label + " must be one of " + v.options.join(", "), 400);
      context[v.name] = value;
    }
    writeSession(res, { user: session.user, context });
    res.json({ context, missingContext: missingContext({ ...session, context }) });
  } catch (err) {
    next(err);
  }
});

// Choices for an app-context value, loaded live from the SAP field it filters on (cached for 10 minutes).
const optionCache = new Map<string, { at: number; values: string[] }>();
app.get("/api/context/:name/options", requireSession, async (req, res, next) => {
  try {
    const v = appConfig.contextVars.find((x) => x.name === String(req.params.name));
    if (!v) throw new MyBtpError("Unknown value", 404);
    if (!v.source) {
      res.json({ values: v.options, live: false });
      return;
    }
    const cached = optionCache.get(v.name);
    if (cached && Date.now() - cached.at < 10 * 60 * 1000) {
      res.json({ values: cached.values, live: true });
      return;
    }
    const entity = entityByKey(v.source.entityKey);
    const field = v.source.field;
    const rows = extractRows(await invoke({ apiId: entity.apiId, entitySet: entity.entitySet, query: { $select: field, $top: 1000 } }));
    const values = [...new Set(rows.map((r) => r[field]).filter((x) => x !== null && x !== undefined && x !== "").map(String))]
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .slice(0, 300);
    optionCache.set(v.name, { at: Date.now(), values });
    res.json({ values, live: true });
  } catch (err) {
    next(err);
  }
});

// --- values -------------------------------------------------------------------
type Values = { params?: Record<string, unknown>; record?: Record<string, unknown>; form?: Record<string, unknown> };

function resolve(source: ValueSource, session: Session, values: Values): unknown {
  switch (source.kind) {
    case "literal":
      return source.value;
    case "context":
      if (!session.context[source.name]) throw new MyBtpError("Choose a value for " + source.name + " first", 400);
      return session.context[source.name];
    case "param":
      return values.params?.[source.name];
    case "field":
      return values.form?.[source.name] ?? values.record?.[source.name];
  }
}

// --- data ----------------------------------------------------------------------
/** Reads the total from OData v4 (@odata.count) or v2 ($inlinecount -> d.__count) responses. */
function extractCount(data: unknown, depth = 0): number | null {
  if (!data || typeof data !== "object" || Array.isArray(data) || depth > 3) return null;
  const obj = data as Record<string, unknown>;
  for (const key of ["@odata.count", "__count", "odata.count"]) {
    const n = Number(obj[key]);
    if (obj[key] !== undefined && Number.isFinite(n)) return n;
  }
  for (const child of Object.values(obj)) {
    const n = extractCount(child, depth + 1);
    if (n !== null) return n;
  }
  return null;
}

function countParams(entity: EntityConfig): Record<string, string> {
  return entity.odata === "v2" ? { $inlinecount: "allpages" } : { $count: "true" };
}

/** The screen's query with its filters resolved for this user (context values, route params). */
function screenQuery(req: Request) {
  const query = queries.get(String(req.params.screenId));
  if (!query) throw new MyBtpError("Unknown screen", 404);
  const entity = entityByKey(query.entityKey);
  const session = sessionOf(req);
  // Only declared route params are accepted from the browser.
  const params: Record<string, string> = {};
  for (const name of query.params) {
    const value = req.query[name];
    if (typeof value !== "string" || !value) throw new MyBtpError("Missing parameter " + name, 400);
    params[name] = value;
  }
  const filter = query.filters
    .map((f) => {
      const value = resolve(f.value, session, { params });
      const field = entity.fields.find((x) => x.name === f.field);
      return f.field + " " + f.operator + " " + literal(field ? field.type : "Edm.String", value, entity.odata);
    })
    .join(" and ");
  return { query, entity, filter };
}

/** Search on the server across the text columns the screen shows. */
function searchFilter(entity: EntityConfig, columns: string[], text: string): string {
  const fields = entity.fields.filter((f) => columns.includes(f.name) && /^Edm\.String$/i.test(f.type)).slice(0, 8);
  if (!fields.length) return "";
  const v = text.replace(/'/g, "''");
  const parts = fields.map((f) =>
    entity.odata === "v2" ? "substringof('" + v + "'," + f.name + ")" : "contains(tolower(" + f.name + "),'" + v.toLowerCase() + "')",
  );
  return "(" + parts.join(" or ") + ")";
}

const and = (...parts: string[]) => parts.filter(Boolean).join(" and ");
const noSearch = new Set<string>();
const noCount = new Set<string>();

app.get("/api/screens/:screenId/rows", requireSession, async (req, res, next) => {
  try {
    const { query, entity, filter: screenFilter } = screenQuery(req);
    const skip = Math.max(Number(req.query.skip) || 0, 0);
    const search = String(req.query.search || "").trim().slice(0, 80);
    // Status chips: only the screen's declared status field can be filtered from the browser.
    const status = typeof req.query.status === "string" ? req.query.status.slice(0, 80) : "";
    const filter = and(
      screenFilter,
      query.statusField && status ? query.statusField + " eq " + literal(fieldType(entity, query.statusField), status, entity.odata) : "",
    );
    const load = async (withSearch: boolean, withCount: boolean) => {
      const odata: Record<string, string | number> = { $top: query.top + 1, $skip: skip };
      const f = and(filter, withSearch && search ? searchFilter(entity, query.select, search) : "");
      if (f) odata.$filter = f;
      if (query.select.length) odata.$select = query.select.join(",");
      if (withCount) Object.assign(odata, countParams(entity));
      return invoke({ apiId: entity.apiId, entitySet: entity.entitySet, query: odata });
    };
    // Some services can't count or search: fall back step by step (the browser then filters what it loaded), and
    // remember it so later requests go straight to what works.
    const canSearch = Boolean(search) && !noSearch.has(query.screenId);
    const canCount = skip === 0 && !noCount.has(query.screenId);
    let data: unknown;
    let searched = canSearch;
    try {
      data = await load(canSearch, canCount);
    } catch (err) {
      if (!(err instanceof MyBtpError) || (!canSearch && !canCount)) throw err;
      try {
        data = await load(canSearch, false);
        if (canCount) noCount.add(query.screenId);
      } catch (err2) {
        if (!canSearch) throw err2;
        data = await load(false, false);
        searched = false;
        noSearch.add(query.screenId);
      }
    }
    const rows = extractRows(data);
    res.json({ rows: rows.slice(0, query.top), hasMore: rows.length > query.top, total: extractCount(data), searched, source: "sap" });
  } catch (err) {
    next(err);
  }
});

/** How many records a list screen has (count tiles). */
app.get("/api/screens/:screenId/count", requireSession, async (req, res, next) => {
  try {
    const { entity, filter } = screenQuery(req);
    const base: Record<string, string | number> = filter ? { $filter: filter } : {};
    try {
      const data = await invoke({ apiId: entity.apiId, entitySet: entity.entitySet, query: { ...base, $top: 1, ...countParams(entity) } });
      const count = extractCount(data);
      if (count !== null) {
        res.json({ count, atLeast: false });
        return;
      }
    } catch {
      // The service can't count: count the keys instead (up to 1000).
    }
    const data = await invoke({ apiId: entity.apiId, entitySet: entity.entitySet, query: { ...base, $top: 1000, $select: entity.keys.join(",") || undefined } as Record<string, string | number> });
    const n = extractRows(data).length;
    res.json({ count: n, atLeast: n >= 1000 });
  } catch (err) {
    next(err);
  }
});

/** Choices for a dropdown: the distinct values of the field in SAP (cached for 10 minutes). */
const valueCache = new Map<string, { at: number; values: string[] }>();
app.get("/api/data/:entity/values", requireSession, async (req, res, next) => {
  try {
    const entity = entityByKey(String(req.params.entity));
    const field = entity.fields.find((f) => f.name === String(req.query.field || ""));
    if (!field) throw new MyBtpError("Unknown field", 404);
    const cacheKey = entity.key + "." + field.name;
    const cached = valueCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 10 * 60 * 1000) {
      res.json({ values: cached.values });
      return;
    }
    const rows = extractRows(await invoke({ apiId: entity.apiId, entitySet: entity.entitySet, query: { $select: field.name, $top: 1000 } }));
    const values = [...new Set(rows.map((r) => r[field.name]).filter((x) => x !== null && x !== undefined && x !== "").map(String))]
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .slice(0, 300);
    valueCache.set(cacheKey, { at: Date.now(), values });
    res.json({ values });
  } catch (err) {
    next(err);
  }
});

app.get("/api/data/:entity/record", requireSession, async (req, res, next) => {
  try {
    const entity = entityByKey(String(req.params.entity));
    const filter = keyFilter(entity, req.query.key);
    const data = await invoke({ apiId: entity.apiId, entitySet: entity.entitySet, query: { $filter: filter, $top: 1 } });
    const row = extractRows(data)[0];
    if (!row) throw new MyBtpError("Record not found", 404);
    res.json({ row, source: "sap" });
  } catch (err) {
    next(err);
  }
});

/** Converts form values to the types SAP expects; only editable fields (and keys on create) are sent. */
function toPayload(entity: EntityConfig, values: Record<string, unknown>, mode: "create" | "update"): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of entity.fields) {
    if (mode === "update" ? !field.editable || field.isKey : !field.editable && !field.isKey) continue;
    if (!(field.name in values)) continue;
    const value = values[field.name];
    if (mode === "create" && (value === undefined || value === null || value === "")) continue;
    payload[field.name] = toSapValue(field, value, entity.odata);
  }
  return payload;
}

// Offline replays: a request the server already handled returns the earlier answer instead of running twice.
const handled = new Map<string, { at: number; status: number; body: unknown }>();
function replayed(req: Request, res: Response): boolean {
  const id = typeof req.body?.requestId === "string" ? req.body.requestId.slice(0, 80) : "";
  const hit = id ? handled.get(sessionOf(req).user.email + ":" + id) : undefined;
  if (hit) res.status(hit.status).json(hit.body);
  return Boolean(hit);
}
function remember(req: Request, status: number, body: unknown) {
  const id = typeof req.body?.requestId === "string" ? req.body.requestId.slice(0, 80) : "";
  if (!id) return;
  const now = Date.now();
  if (handled.size > 5000) for (const [k, v] of handled) if (v.at < now - 24 * 60 * 60 * 1000 || handled.size > 4000) handled.delete(k);
  handled.set(sessionOf(req).user.email + ":" + id, { at: now, status, body });
}

app.post("/api/data/:entity", requireSession, async (req, res, next) => {
  try {
    if (replayed(req, res)) return;
    const entity = entityByKey(String(req.params.entity));
    if (!entity.allowCreate) throw new MyBtpError("This app can't create " + entity.label, 403);
    const values = req.body?.values && typeof req.body.values === "object" ? req.body.values : req.body || {};
    const data = await invoke({ apiId: entity.apiId, entitySet: entity.entitySet, method: "POST", payload: toPayload(entity, values, "create") });
    const body = { row: extractRows(data)[0] || null, source: "sap" };
    console.log("[create] " + entity.label + " by " + sessionOf(req).user.email);
    remember(req, 201, body);
    res.status(201).json(body);
  } catch (err) {
    next(err);
  }
});

app.patch("/api/data/:entity/record", requireSession, async (req, res, next) => {
  try {
    const entity = entityByKey(String(req.params.entity));
    if (!entity.allowUpdate) throw new MyBtpError("This app can't change " + entity.label, 403);
    const payload = toPayload(entity, req.body?.values || {}, "update");
    if (!Object.keys(payload).length) throw new MyBtpError("Nothing to save", 400);
    await invoke({ apiId: entity.apiId, method: "PATCH", keyOrPath: "/" + entity.entitySet + "(" + keyPredicate(entity, req.query.key) + ")", payload });
    console.log("[update] " + entity.label + " by " + sessionOf(req).user.email + ": " + Object.keys(payload).join(", "));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/data/:entity/record", requireSession, async (req, res, next) => {
  try {
    const entity = entityByKey(String(req.params.entity));
    if (!entity.allowDelete) throw new MyBtpError("This app can't delete " + entity.label, 403);
    await invoke({ apiId: entity.apiId, method: "DELETE", keyOrPath: "/" + entity.entitySet + "(" + keyPredicate(entity, req.query.key) + ")" });
    console.log("[delete] " + entity.label + " by " + sessionOf(req).user.email);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --- charts ----------------------------------------------------------------------------
/** Groups a list screen's records by a field (dates by month) and counts them or sums a number field. */
app.get("/api/charts/:chartId", requireSession, async (req, res, next) => {
  try {
    const chart = appConfig.charts.find((c) => c.id === String(req.params.chartId));
    if (!chart) throw new MyBtpError("Unknown chart", 404);
    req.params.screenId = chart.screenId;
    const { entity, filter } = screenQuery(req);
    const group = entity.fields.find((f) => f.name === chart.groupBy);
    if (!group) throw new MyBtpError("Unknown chart field", 400);
    const measure = chart.measure ? entity.fields.find((f) => f.name === chart.measure) : undefined;
    const LIMIT = 2000;
    const odata: Record<string, string | number> = { $top: LIMIT + 1, $select: [group.name, measure ? measure.name : ""].filter(Boolean).join(",") };
    if (filter) odata.$filter = filter;
    const rows = extractRows(await invoke({ apiId: entity.apiId, entitySet: entity.entitySet, query: odata }));
    const isDate = /date/i.test(group.type);
    const totals = new Map<string, number>();
    for (const row of rows.slice(0, LIMIT)) {
      let label: string;
      if (isDate) {
        const d = toDate(row[group.name]);
        label = d ? d.toISOString().slice(0, 7) : "—";
      } else {
        const v = row[group.name];
        label = v === null || v === undefined || v === "" ? "—" : String(v);
      }
      const add = measure ? Number(row[measure.name]) || 0 : 1;
      totals.set(label, (totals.get(label) || 0) + add);
    }
    let points = [...totals].map(([label, value]) => ({ label, value: Math.round(value * 100) / 100 }));
    if (isDate) points = points.sort((a, b) => a.label.localeCompare(b.label)).slice(-12);
    else {
      points.sort((a, b) => b.value - a.value);
      if (points.length > 8) {
        const other = points.slice(7).reduce((sum, p) => sum + p.value, 0);
        points = points.slice(0, 7).concat({ label: "Other", value: Math.round(other * 100) / 100 });
      }
    }
    res.json({ points, partial: rows.length > LIMIT, measure: measure ? measure.label || measure.name : null });
  } catch (err) {
    next(err);
  }
});

// --- SAP actions ---------------------------------------------------------------------
async function runSapAction(action: ActionConfig, session: Session, values: Values) {
  // "{Field}" placeholders: form value, then record field, then app context.
  const keyOrPath = action.path.replace(/\{([A-Za-z0-9_]+)\}/g, (_m: string, name: string) => {
    const value = values.form?.[name] ?? values.record?.[name] ?? values.params?.[name] ?? session.context[name];
    if (value === undefined || value === null || value === "") throw new MyBtpError("Missing value for " + name, 400);
    return encodeURIComponent(String(value)).replace(/'/g, "''");
  });
  const payload: Record<string, unknown> = {};
  for (const p of action.params) {
    const value = resolve(p.value, session, values);
    if (value !== undefined && value !== "") payload[p.name] = value;
  }
  const data = await invoke({ apiId: action.apiId, method: action.method, keyOrPath, payload });
  const result = extractRows(data)[0] || null;
  const resultValue = action.resultField && result ? result[action.resultField] : undefined;
  console.log("[action] " + action.label + " by " + session.user.email + " -> " + (resultValue ?? "ok"));
  return { result, resultValue: resultValue ?? null };
}

app.post("/api/actions/:actionId", requireSession, async (req, res, next) => {
  try {
    if (replayed(req, res)) return;
    const action = actions.get(String(req.params.actionId));
    if (!action) throw new MyBtpError("Unknown action", 404);
    const values: Values = { params: req.body?.params || {}, record: req.body?.record || {}, form: req.body?.form || {} };
    const { result, resultValue } = await runSapAction(action, sessionOf(req), values);
    const body = { ok: true, message: action.successMessage, result, resultValue };
    remember(req, 200, body);
    res.json(body);
  } catch (err) {
    next(err);
  }
});

// --- record panels and line processing -------------------------------------------------
/** The child records of one record (e.g. a purchase order's items), filtered on the fields that link them. */
async function loadLines(screenId: string, id: unknown, top = 500) {
  const panel = panels.get(screenId);
  if (!panel) throw new MyBtpError("Unknown screen", 404);
  const parent = entityByKey(panel.parentKey);
  const child = entityByKey(panel.childKey);
  const key = decodeKey(id);
  keyParts(parent, id); // validates the id
  const filter = panel.link
    .map((l) => l.child + " eq " + literal(fieldType(child, l.child), key[l.parent], child.odata))
    .join(" and ");
  const query: Record<string, string | number> = { $filter: filter, $top: top };
  if (panel.select.length) query.$select = panel.select.join(",");
  const rows = extractRows(await invoke({ apiId: child.apiId, entitySet: child.entitySet, query }));
  return { parent, child, rows };
}

app.get("/api/screens/:screenId/items", requireSession, async (req, res, next) => {
  try {
    const { rows } = await loadLines(String(req.params.screenId), req.query.key);
    res.json({ rows, source: "sap" });
  } catch (err) {
    next(err);
  }
});

/** Value of a posting source for one line. */
function postValue(source: string, ctx: { header: Record<string, unknown>; line: Record<string, unknown>; input: Record<string, unknown>; session: Session }): unknown {
  const s = source.trim();
  if (s === "today") return new Date().toISOString().slice(0, 10);
  const lit = /^'([^']*)'$/.exec(s);
  if (lit) return lit[1];
  const m = /^(header|line|input|context)\.([A-Za-z0-9_]+)$/.exec(s);
  if (!m) throw new MyBtpError("Invalid posting value " + s, 500);
  if (m[1] === "header") return ctx.header[m[2]];
  if (m[1] === "line") return ctx.line[m[2]];
  if (m[1] === "input") return ctx.input[m[2]];
  if (!ctx.session.context[m[2]]) throw new MyBtpError("Choose a value for " + m[2] + " first", 400);
  return ctx.session.context[m[2]];
}

function mapped(entity: EntityConfig, mappings: PostMapping[], ctx: Parameters<typeof postValue>[1]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const m of mappings) {
    const field = entity.fields.find((f) => f.name === m.target);
    if (!field) continue;
    const value = postValue(m.source, ctx);
    if (value === undefined || value === null || value === "") continue;
    out[m.target] = toSapValue(field, value, entity.odata);
  }
  return out;
}

/**
 * Posts the lines a user worked through. Line values always come from SAP (re-read here); the browser only sends which
 * lines to post and what was entered for each.
 */
app.post("/api/process/:screenId/post", requireSession, async (req, res, next) => {
  try {
    if (replayed(req, res)) return;
    const screenId = String(req.params.screenId);
    const cfg = processes.get(screenId);
    if (!cfg || cfg.post.kind === "none") throw new MyBtpError("Posting is not set up for this screen", 400);
    const session = sessionOf(req);
    const { parent, child, rows } = await loadLines(screenId, req.query.key);
    const headerRows = extractRows(await invoke({ apiId: parent.apiId, entitySet: parent.entitySet, query: { $filter: keyFilter(parent, req.query.key), $top: 1 } }));
    const header = headerRows[0];
    if (!header) throw new MyBtpError("Record not found", 404);

    const sent: { lineId?: unknown; inputs?: Record<string, unknown> }[] = Array.isArray(req.body?.lines) ? req.body.lines.slice(0, 500) : [];
    const work = sent.map((entry) => {
      const key = decodeKey(entry.lineId);
      const line = rows.find((r) => child.keys.every((k) => String(r[k]) === String(key[k])));
      if (!line) throw new MyBtpError("A line was changed in SAP - reload and try again", 409);
      const input: Record<string, unknown> = {};
      for (const i of cfg.inputs) {
        const raw = entry.inputs ? entry.inputs[i.name] : undefined;
        const empty = raw === undefined || raw === null || String(raw).trim() === "";
        if (empty) {
          if (i.required) throw new MyBtpError(i.label + " is missing on a line", 400);
          continue;
        }
        if (i.type === "number" && !Number.isFinite(Number(raw))) throw new MyBtpError(i.label + " must be a number", 400);
        input[i.name] = i.type === "number" ? Number(raw) : String(raw).slice(0, 200);
      }
      return { line, input };
    });
    if (!work.length) throw new MyBtpError("Choose at least one line to post", 400);

    let resultValue: unknown = null;
    let result: Record<string, unknown> | null = null;
    const post = cfg.post;
    if (post.kind === "create") {
      const doc = entityByKey(post.entityKey);
      const itemEntity = entityByKey(post.itemEntityKey);
      const payload = mapped(doc, post.header, { header, line: work[0].line, input: work[0].input, session });
      const items = work.map((w) => mapped(itemEntity, post.item, { header, line: w.line, input: w.input, session }));
      payload[post.itemsProperty] = doc.odata === "v2" ? { results: items } : items;
      const data = await invoke({ apiId: doc.apiId, entitySet: doc.entitySet, method: "POST", payload });
      result = extractRows(data)[0] || null;
      resultValue = post.resultField && result ? result[post.resultField] ?? null : null;
    } else if (post.kind === "update-items") {
      let done = 0;
      for (const w of work) {
        const payload = mapped(child, post.item, { header, line: w.line, input: w.input, session });
        if (!Object.keys(payload).length) continue;
        try {
          await invoke({ apiId: child.apiId, method: "PATCH", keyOrPath: "/" + child.entitySet + "(" + rowPredicate(child, w.line) + ")", payload });
          done++;
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          throw new MyBtpError((done ? done + " of " + work.length + " lines were posted. " : "") + "Line failed: " + message, err instanceof MyBtpError ? err.status : 502);
        }
      }
      resultValue = done + " line" + (done === 1 ? "" : "s");
    } else {
      const action = actions.get(post.actionId);
      if (!action) throw new MyBtpError("Unknown action", 500);
      let done = 0;
      for (const w of work) {
        try {
          const r = await runSapAction(action, session, { record: { ...header, ...w.line }, form: w.input, params: {} });
          resultValue = r.resultValue;
          done++;
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          throw new MyBtpError((done ? done + " of " + work.length + " lines were posted. " : "") + "Line failed: " + message, err instanceof MyBtpError ? err.status : 502);
        }
      }
      if (resultValue === null) resultValue = done + " line" + (done === 1 ? "" : "s");
    }
    console.log("[post] " + cfg.postLabel + " by " + session.user.email + ": " + work.length + " lines -> " + String(resultValue ?? "ok"));
    const body = { ok: true, message: cfg.postLabel + " done", result, resultValue, lines: work.length };
    remember(req, 200, body);
    res.json(body);
  } catch (err) {
    next(err);
  }
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const status = err instanceof MyBtpError ? err.status : 500;
  const message = err instanceof Error ? err.message : "Unexpected error";
  if (status >= 500) console.error(err);
  res.status(status).json({ error: message });
});

// In production the backend also serves the built UI.
const dist = path.resolve("dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile("index.html", { root: dist }));
}

const port = Number(process.env.PORT || 8787);
app.listen(port, () => {
  console.log("Server listening on http://localhost:" + port);
  if (!isConfigured()) console.warn("MyBTP AI is not configured yet - copy .env.example to .env and fill it in.");
});
