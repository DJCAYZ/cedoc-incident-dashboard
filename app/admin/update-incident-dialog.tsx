"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { addIncidentUpdate, type Incident } from "../actions";
import { SeverityLabel } from "@/components/severity";
import { OPEN_STATUSES, formatDuration } from "@/lib/incidents";

/** Quick update: change status, add a note (stamped with time + name), or resolve. Bottom sheet on phones. */
export function UpdateIncidentDialog({ incident, now, onClose, onSaved }: { incident: Incident; now: number; onClose: () => void; onSaved: (message: string) => void }) {
  const isClosed = incident.status === "Closed";
  // A resolved incident stays resolved unless someone picks an open status (reopen).
  const [status, setStatus] = useState(incident.status);
  const choices: string[] = isClosed ? ["Closed", ...OPEN_STATUSES] : [...OPEN_STATUSES];
  const [note, setNote] = useState("");
  const [resolve, setResolve] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const nothingToSave = !resolve && !note.trim() && status === incident.status;

  async function save() {
    setSaving(true);
    setError("");
    try {
      await addIncidentUpdate(incident.id, { status, note, resolve });
      onSaved(resolve ? "Incident resolved" : "Update saved");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
      setSaving(false);
    }
  }

  const chip = (on: boolean) =>
    `rounded-full border px-3.5 py-2 text-sm font-semibold ${on ? "border-[#338ced] bg-[#338ced]/15 text-[#e0efff]" : "border-slate-600/70 text-slate-300 hover:bg-slate-800/60"}`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 lg:items-center" role="dialog" aria-modal="true" aria-labelledby="upd-title" onClick={onClose}>
      <div
        className="flex max-h-[92vh] w-full flex-col gap-4 overflow-y-auto rounded-t-3xl border border-slate-700 bg-slate-900 px-5 pb-7 pt-3 lg:max-w-lg lg:rounded-2xl lg:pb-5 lg:pt-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1.5 w-11 rounded-full bg-slate-700 lg:hidden" aria-hidden />
        <div>
          <div className="flex items-center justify-between gap-3">
            <SeverityLabel severity={incident.severity} iconSize={15} className="text-sm" />
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold tabular-nums text-slate-400">{isClosed ? "Resolved" : `Open ${formatDuration(now - incident.created_at)}`}</span>
              <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="Close">
                <X size={18} />
              </button>
            </div>
          </div>
          <h2 id="upd-title" className="mt-1.5 text-lg font-extrabold">{incident.name}</h2>
          <p className="text-sm text-slate-400">
            {incident.barangay}
            {incident.location ? ` · ${incident.location}` : ""}
          </p>
        </div>

        <div>
          <div className="mb-2 text-[0.72rem] font-bold uppercase tracking-[0.08em] text-slate-400">Status</div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Status">
            {choices.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={!resolve && status === s} disabled={resolve} onClick={() => setStatus(s)} className={`${chip(!resolve && status === s)} disabled:opacity-40`}>
                {s === "Closed" ? "Resolved" : isClosed ? `Reopen · ${s}` : s}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="upd-note" className="mb-2 block text-[0.72rem] font-bold uppercase tracking-[0.08em] text-slate-400">
            Update note
          </label>
          <textarea
            id="upd-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What changed? e.g. Patient brought to hospital."
            className="w-full resize-y rounded-xl border border-slate-700 bg-[#0b1326] p-3 text-[0.95rem] text-white placeholder-slate-500 focus:border-[#338ced] focus:outline-none focus:ring-2 focus:ring-[#338ced]/40"
            maxLength={2000}
            autoFocus
          />
          <p className="mt-1 text-xs text-slate-500">Added to the incident&apos;s log with the time and your name.</p>
        </div>

        {!isClosed && (
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 px-4 py-3 text-[0.95rem] font-bold">
            Mark as resolved
            <input type="checkbox" checked={resolve} onChange={(e) => setResolve(e.target.checked)} className="peer sr-only" />
            <span className="relative h-7 w-12 rounded-full bg-slate-700 transition-colors after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-[#0aac23] peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-[#338ced]" aria-hidden />
          </label>
        )}

        {error && <p className="text-sm font-semibold text-rose-300" role="alert">{error}</p>}

        <button
          type="button"
          onClick={save}
          disabled={saving || nothingToSave}
          className="inline-flex h-13 items-center justify-center gap-2 rounded-xl bg-[#338ced] py-3.5 text-base font-extrabold text-white hover:bg-[#2b7fd8] disabled:opacity-50"
        >
          <Check size={19} strokeWidth={2.8} aria-hidden />
          {saving ? "Saving…" : resolve ? "Save and resolve" : "Save update"}
        </button>
      </div>
    </div>
  );
}
