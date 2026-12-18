// Display helpers for SAP values (handles OData v2 "/Date(...)/" and v4 ISO dates).
export function formatValue(value: unknown, type = "string"): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return "";
  if (type === "boolean") return value === true || value === "true" ? "Yes" : "No";
  const v2 = /^\/Date\((-?\d+)/.exec(String(value));
  if (type === "date" || type === "datetime" || v2) {
    const date = v2 ? new Date(Number(v2[1])) : new Date(String(value));
    if (Number.isNaN(date.getTime())) return String(value);
    // Date-only values are calendar dates (stored as UTC midnight): show them in UTC so they never shift a day.
    return type === "date" ? date.toLocaleDateString(undefined, { timeZone: "UTC" }) : date.toLocaleString();
  }
  if (type === "currency" || type === "number") {
    const n = Number(value);
    if (Number.isNaN(n)) return String(value);
    return type === "currency"
      ? n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : n.toLocaleString();
  }
  return String(value);
}

/** Value for an input: SAP dates ("/Date(ms)/" or ISO) become what date/time inputs expect. */
export function toInputValue(value: unknown, control: string): string {
  if (value === undefined || value === null) return "";
  const text = String(value);
  if (control !== "Date" && control !== "DateTime") return text;
  if (control === "Date" && /^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const v2 = /^\/Date\((-?\d+)/.exec(text);
  const date = v2 ? new Date(Number(v2[1])) : new Date(text);
  if (Number.isNaN(date.getTime())) return text;
  if (control === "Date") return date.toISOString().slice(0, 10);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}
