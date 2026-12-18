// Lets the user choose the app context (e.g. warehouse) used in every SAP query.
// The choices are loaded live from SAP (the values that exist in the data this app shows), never a fixed list.
import { useEffect, useState, type FormEvent } from "react";

import { request } from "../lib/api";
import { useSession } from "../lib/session";

export default function ContextPicker({ onDone }: { onDone?: () => void }) {
  const { contextVars, context, setContext } = useSession();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(contextVars.map((v) => [v.name, context[v.name] || v.defaultValue || ""])),
  );
  const [choices, setChoices] = useState<Record<string, string[] | "loading" | "error">>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    for (const v of contextVars) {
      if (!v.source && !v.options.length) continue;
      setChoices((c) => ({ ...c, [v.name]: "loading" }));
      request<{ values: string[] }>("/api/context/" + encodeURIComponent(v.name) + "/options")
        .then((data) => setChoices((c) => ({ ...c, [v.name]: data.values })))
        .catch(() => setChoices((c) => ({ ...c, [v.name]: "error" })));
    }
  }, [contextVars]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await setContext(values);
      if (onDone) onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-[var(--app-radius)] border border-[var(--app-border)] bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Where are you working?</h2>
        {contextVars.map((v) => {
          const list = choices[v.name];
          const set = (value: string) => setValues({ ...values, [v.name]: value });
          return (
            <label key={v.name} className="block space-y-1">
              <span className="text-xs font-medium text-slate-500">
                {v.label}
                {v.required ? <span className="text-red-600"> *</span> : null}
              </span>
              {Array.isArray(list) && list.length && list.length <= 50 ? (
                <select value={values[v.name]} onChange={(e) => set(e.target.value)} required={v.required} className="h-11 w-full rounded-[var(--app-radius)] border border-[var(--app-border)] bg-white px-3">
                  <option value="">Choose…</option>
                  {values[v.name] && !list.includes(values[v.name]!) ? <option value={values[v.name]}>{values[v.name]}</option> : null}
                  {list.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <>
                  <input
                    value={values[v.name]}
                    onChange={(e) => set(e.target.value)}
                    required={v.required}
                    list={Array.isArray(list) ? "ctx-" + v.name : undefined}
                    placeholder={list === "loading" ? "Loading values from SAP…" : Array.isArray(list) ? "Type to search " + list.length + " values" : ""}
                    className="h-11 w-full rounded-[var(--app-radius)] border border-[var(--app-border)] px-3"
                  />
                  {Array.isArray(list) ? (
                    <datalist id={"ctx-" + v.name}>
                      {list.map((o) => (
                        <option key={o} value={o} />
                      ))}
                    </datalist>
                  ) : null}
                </>
              )}
              {list === "error" ? <span className="text-[11px] text-slate-500">Couldn't load the values from SAP - type the value.</span> : null}
            </label>
          );
        })}
        {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
        <button type="submit" className="h-11 w-full rounded-[var(--app-radius)] bg-[var(--app-primary)] font-medium text-white">Continue</button>
      </form>
    </div>
  );
}
