"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, CircleAlert, Crosshair, LocateFixed, MapPin, Plus, X } from "lucide-react";
import { createIncident, updateIncident, type Incident, type InsertIncident, type Session } from "../actions";
import {
  BARANGAYS,
  INCIDENT_TYPES,
  OPEN_STATUSES,
  RESPONDING_UNITS,
  SEVERITIES,
  SEVERITY_COLOR,
  joinLocation,
  mapNameFromBarangay,
  parseUnits,
  severityLevel,
  splitLocation,
  toggleUnit,
} from "@/lib/incidents";
import { barangayAt } from "@/lib/barangay-geo";
import { SeverityIcon } from "@/components/severity";
import { fmt, fromManilaInput, toManilaInput } from "@/lib/time";
import { BarangayMiniMap } from "./barangay-mini-map";
import streetsData from "../../public/map/streets.json";

const LocationPickerMap = dynamic(() => import("./location-picker-map"), { ssr: false });

type StreetList = { major?: { name: string }[]; minor?: { name: string }[] };
const STREETS = streetsData as unknown as Record<string, StreetList>;
function streetsFor(barangay: string) {
  const s = STREETS[mapNameFromBarangay(barangay)];
  return s ? [...(s.major ?? []), ...(s.minor ?? [])].map((x) => x.name) : [];
}

/** Current time; kept outside components so event handlers can read the clock. */
const currentTime = () => Date.now();

const toLocalInput = toManilaInput;

const field =
  "w-full rounded-xl border border-slate-700 bg-[#0b1326] px-3 py-2.5 text-[0.95rem] text-white placeholder-slate-500 focus:border-[#338ced] focus:outline-none focus:ring-2 focus:ring-[#338ced]/40";
const chip = (on: boolean) =>
  `inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors ${
    on ? "border-[#338ced] bg-[#338ced]/15 text-[#e0efff]" : "border-slate-600/70 text-slate-300 hover:border-slate-500 hover:bg-slate-800/60"
  }`;

function Step({ n, title, children, error }: { n: number; title: string; children: ReactNode; error?: string }) {
  return (
    <section>
      <h3 className="mb-2.5 flex items-center gap-2.5 text-[0.8rem] font-extrabold uppercase tracking-[0.1em] text-slate-300">
        <span className="grid h-[1.4rem] w-[1.4rem] place-items-center rounded-full bg-[#338ced] text-xs tracking-normal text-white">{n}</span>
        {title}
        <span className="text-[#f18a59]" aria-hidden>*</span>
      </h3>
      {children}
      {error && (
        <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-rose-300" role="alert">
          <CircleAlert size={15} aria-hidden /> {error}
        </p>
      )}
    </section>
  );
}

function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[0.72rem] font-bold uppercase tracking-[0.06em] text-slate-400">
      {children}
    </label>
  );
}

function Optional({ title, summary, open, onToggle, children }: { title: string; summary?: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-800">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
        <span className="flex items-center gap-2 text-[0.95rem] font-semibold text-slate-200">
          {open ? <ChevronDown size={17} aria-hidden /> : <Plus size={17} aria-hidden />}
          {title}
        </span>
        <span className="truncate text-xs font-semibold text-slate-500">{summary}</span>
      </button>
      {open && <div className="border-t border-slate-800 px-4 pb-4 pt-3">{children}</div>}
    </div>
  );
}

function NumberField({ id, label, value, onChange }: { id: string; label: string; value: number | ""; onChange: (v: number | "") => void }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onChange={(e) => onChange(e.target.value === "" ? "" : Math.max(0, Number(e.target.value)))}
        className={`${field} text-center font-bold tabular-nums`}
      />
    </div>
  );
}

export function LogIncidentForm({ sessions, editIncident, returnTo }: { sessions: Session[]; editIncident: Incident | null; returnTo: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  const isEdit = !!editIncident;
  const initial = useMemo(() => {
    const inc = editIncident;
    const loc = inc ? splitLocation(inc.location, streetsFor(inc.barangay)) : { street: "", landmark: "" };
    return {
      sessionId: inc?.session_id ?? sessions[0]?.id ?? 0,
      type: inc?.type ?? "",
      severity: inc?.severity ?? SEVERITIES[3],
      name: inc?.name ?? "",
      barangay: inc?.barangay && inc.barangay !== "Unknown" ? inc.barangay : "",
      street: loc.street,
      landmark: loc.landmark,
      lat: inc?.latitude ?? null,
      lng: inc?.longitude ?? null,
      units: parseUnits(inc?.responding_unit),
      status: inc?.status && inc.status !== "Closed" ? inc.status : inc?.status ?? OPEN_STATUSES[0],
      responder: inc && inc.responder !== "Unknown" ? inc.responder : "",
      dead: (inc?.casualties_dead ?? 0) as number | "",
      injured: (inc?.casualties_injured ?? 0) as number | "",
      missing: (inc?.casualties_missing ?? 0) as number | "",
      evacFamilies: (inc?.evacuated_families ?? 0) as number | "",
      evacIndividuals: (inc?.evacuated_individuals ?? 0) as number | "",
      callerName: inc?.caller_name ?? "",
      callerPhone: inc?.caller_phone ?? "",
      callerAge: (inc?.caller_age ?? "") as number | "",
      details: inc?.details ?? "",
      occurredAt: inc ? toLocalInput(inc.created_at) : "",
    };
  }, [editIncident, sessions]);

  const [f, setF] = useState(initial);
  const set = <K extends keyof typeof initial>(key: K, value: (typeof initial)[K]) => setF((prev) => ({ ...prev, [key]: value }));

  const [timeEdited, setTimeEdited] = useState(isEdit);
  const [open, setOpen] = useState({
    casualties: isEdit && [initial.dead, initial.injured, initial.missing, initial.evacFamilies, initial.evacIndividuals].some((n) => Number(n) > 0),
    caller: isEdit && !!(initial.callerName || initial.callerPhone || initial.callerAge !== ""),
    notes: isEdit,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState("");
  const [picker, setPicker] = useState(false);
  const [geo, setGeo] = useState<{ state: "idle" | "busy" | "ok" | "error"; text?: string }>({ state: "idle" });
  const [brgyFocus, setBrgyFocus] = useState(false);
  const [allTypes, setAllTypes] = useState(false);
  const [streetFocus, setStreetFocus] = useState(false);

  // "When it happened" follows the clock until someone changes it.
  useEffect(() => {
    if (timeEdited) return;
    const tick = () => setF((prev) => ({ ...prev, occurredAt: toLocalInput(currentTime()) }));
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [timeEdited]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const validBarangay = BARANGAYS.find((b) => b.name.toLowerCase() === f.barangay.trim().toLowerCase());
  const brgyMatches = BARANGAYS.filter((b) => b.name.toLowerCase().includes(f.barangay.trim().toLowerCase()));
  const streetOptions = validBarangay ? streetsFor(validBarangay.name).filter((s) => s.toLowerCase().includes(f.street.trim().toLowerCase())) : [];
  const level = severityLevel(f.severity);

  const sessionChoices = useMemo(() => {
    if (!editIncident?.session_id || sessions.some((s) => s.id === editIncident.session_id)) return sessions;
    return [...sessions, { id: editIncident.session_id, name: `Event #${editIncident.session_id} (closed)` } as Session];
  }, [sessions, editIncident]);

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setGeo({ state: "error", text: "This device can't share its location." });
      return;
    }
    setGeo({ state: "busy", text: "Finding your location…" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const found = barangayAt(latitude, longitude);
        setF((prev) => ({ ...prev, lat: latitude, lng: longitude, barangay: found ?? prev.barangay }));
        setGeo(
          found
            ? { state: "ok", text: `${found} · ±${Math.round(accuracy)} m` }
            : { state: "error", text: `Pin set, but it's outside San Juan (±${Math.round(accuracy)} m). Pick the barangay yourself.` }
        );
      },
      (err) =>
        setGeo({
          state: "error",
          text:
            err.code === err.PERMISSION_DENIED
              ? "Location is blocked. Allow it in the browser, or drop the pin on the map."
              : "Couldn't get your location. Try again or drop the pin on the map.",
        }),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }
    );
  }

  function reset() {
    setF({ ...initial, sessionId: f.sessionId, occurredAt: toLocalInput(currentTime()) });
    setTimeEdited(false);
    setErrors({});
    setGeo({ state: "idle" });
    setOpen({ casualties: false, caller: false, notes: false });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!f.sessionId) errs.event = "There's no active event to log this under.";
    if (!f.type) errs.what = "Pick what kind of incident this is.";
    else if (!f.name.trim()) errs.what = "Describe what happened in a few words.";
    if (!validBarangay) errs.where = "Pick a barangay of San Juan from the list.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const at = fromManilaInput(f.occurredAt);
    const data: InsertIncident = {
      session_id: Number(f.sessionId),
      name: f.name.trim(),
      type: f.type,
      severity: f.severity,
      status: f.status,
      barangay: validBarangay!.name,
      location: joinLocation(f.street, f.landmark),
      latitude: f.lat,
      longitude: f.lng,
      responding_unit: f.units.join(", "),
      responder: f.responder.trim() || "Unknown",
      casualties_dead: Number(f.dead || 0),
      casualties_injured: Number(f.injured || 0),
      casualties_missing: Number(f.missing || 0),
      evacuated_families: Number(f.evacFamilies || 0),
      evacuated_individuals: Number(f.evacIndividuals || 0),
      details: f.details,
      caller_name: f.callerName.trim(),
      caller_phone: f.callerPhone.trim(),
      caller_age: f.callerAge === "" ? null : Number(f.callerAge),
      created_at: Number.isFinite(at) ? at : currentTime(),
    };

    setSubmitting(true);
    try {
      if (isEdit) {
        await updateIncident(editIncident!.id, data);
        await queryClient.invalidateQueries();
        router.push(returnTo);
        router.refresh();
      } else {
        await createIncident(data);
        await queryClient.invalidateQueries();
        reset();
        setToast("Incident logged");
        router.refresh();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (error) {
      setErrors({ submit: error instanceof Error ? error.message : "Couldn't save. Check your connection and try again." });
    } finally {
      setSubmitting(false);
    }
  }

  if (sessions.length === 0 && !isEdit) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 px-6 py-16 text-center">
        <CircleAlert size={32} className="text-slate-500" aria-hidden />
        <p className="text-lg font-bold text-slate-200">No active event</p>
        <p className="max-w-sm text-sm text-slate-400">Incidents are logged under an event. A CEDOC admin can start one under Event setup.</p>
      </div>
    );
  }

  const casualtySummary = [
    f.injured && `${f.injured} injured`,
    f.dead && `${f.dead} dead`,
    f.missing && `${f.missing} missing`,
    f.evacIndividuals && `${f.evacIndividuals} evacuated`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          formRef.current?.requestSubmit();
        }
      }}
      className="relative flex flex-col gap-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6"
      noValidate
    >
      <div>
        <h2 className="text-[1.35rem] font-extrabold">{isEdit ? `Edit incident #${editIncident!.id}` : "Log an incident"}</h2>
        <p className="mt-1 text-sm text-slate-400">
          {isEdit
            ? `Logged by ${editIncident!.call_taker}. Changes are saved for everyone right away.`
            : "Only sections 1–3 are required. Casualties, caller details and notes can be added now or later."}
        </p>
      </div>

      {sessionChoices.length > 1 && (
        <div>
          <Label htmlFor="event">Event</Label>
          <select id="event" value={f.sessionId} onChange={(e) => set("sessionId", Number(e.target.value))} className={field}>
            {sessionChoices.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {errors.event && <p className="mt-1 text-sm text-rose-300">{errors.event}</p>}
        </div>
      )}

      <Step n={1} title="What happened" error={errors.what}>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Type of incident">
          {INCIDENT_TYPES.map((t, i) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={f.type === t}
              onClick={() => set("type", t)}
              className={`${chip(f.type === t)} ${i >= 6 && !allTypes && f.type !== t ? "max-sm:hidden" : ""}`}
            >
              {f.type === t && <Check size={14} strokeWidth={2.8} aria-hidden />}
              {t}
            </button>
          ))}
          {!allTypes && (
            <button type="button" onClick={() => setAllTypes(true)} className={`${chip(false)} sm:hidden`}>
              More types <ChevronDown size={14} aria-hidden />
            </button>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Severity">
          {SEVERITIES.map((s) => {
            const lv = severityLevel(s);
            const on = f.severity === s;
            return (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set("severity", s)}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border text-[0.95rem] font-bold transition-colors"
                style={on ? { borderColor: SEVERITY_COLOR[lv], background: `${SEVERITY_COLOR[lv]}22` } : { borderColor: "rgb(71 85 105 / .7)" }}
              >
                <SeverityIcon level={lv} size={17} />
                {lv}
              </button>
            );
          })}
        </div>
        <div className="mt-3">
          <Label htmlFor="name">In a few words</Label>
          <input id="name" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Collapsed spectator, unresponsive" className={field} maxLength={160} />
        </div>
      </Step>

      <Step n={2} title="Where" error={errors.where}>
        <div className="grid gap-3">
          <div className="relative">
            <Label htmlFor="barangay">Barangay</Label>
            <div className="relative">
              <MapPin size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                id="barangay"
                value={f.barangay}
                onChange={(e) => set("barangay", e.target.value)}
                onFocus={() => setBrgyFocus(true)}
                onBlur={() =>
                  setTimeout(() => {
                    setBrgyFocus(false);
                    const match = BARANGAYS.find((b) => b.name.toLowerCase() === f.barangay.trim().toLowerCase());
                    if (match) set("barangay", match.name);
                  }, 150)
                }
                placeholder="Type to search…"
                autoComplete="off"
                className={`${field} pl-9 ${f.barangay && !validBarangay && !brgyFocus ? "border-rose-500" : ""}`}
              />
              {validBarangay && (
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">District {validBarangay.district}</span>
              )}
            </div>
            {brgyFocus && (
              <div className="absolute inset-x-0 top-[calc(100%+4px)] z-30 max-h-64 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 py-1 shadow-2xl">
                {[1, 2].map((d) => {
                  const list = brgyMatches.filter((b) => b.district === d);
                  if (!list.length) return null;
                  return (
                    <div key={d}>
                      <div className="sticky top-0 bg-slate-950 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-widest text-slate-500">District {d}</div>
                      {list.map((b) => (
                        <button
                          key={b.name}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setF((prev) => ({ ...prev, barangay: b.name, street: prev.barangay === b.name ? prev.street : "" }));
                            setBrgyFocus(false);
                          }}
                          className="flex w-full items-center justify-between px-4 py-2 text-left text-sm text-slate-200 hover:bg-[#338ced]/20"
                        >
                          {b.name}
                          {validBarangay?.name === b.name && <Check size={14} className="text-[#9dc8f7]" aria-hidden />}
                        </button>
                      ))}
                    </div>
                  );
                })}
                {brgyMatches.length === 0 && <div className="px-4 py-3 text-center text-sm italic text-slate-500">No barangay matches that.</div>}
              </div>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Label htmlFor="street">Street</Label>
              <input
                id="street"
                value={f.street}
                onChange={(e) => set("street", e.target.value)}
                onFocus={() => setStreetFocus(true)}
                onBlur={() => setTimeout(() => setStreetFocus(false), 150)}
                placeholder={validBarangay ? "Search or type…" : "Pick a barangay first"}
                autoComplete="off"
                className={field}
              />
              {streetFocus && streetOptions.length > 0 && (
                <div className="absolute inset-x-0 top-[calc(100%+4px)] z-30 max-h-56 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 py-1 shadow-2xl">
                  {streetOptions.slice(0, 60).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        set("street", s);
                        setStreetFocus(false);
                      }}
                      className="block w-full px-4 py-2 text-left text-sm text-slate-200 hover:bg-[#338ced]/20"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <Label htmlFor="landmark">Landmark / exact spot</Label>
              <input id="landmark" value={f.landmark} onChange={(e) => set("landmark", e.target.value)} placeholder="e.g. near Pinaglabanan Shrine" className={field} />
            </div>
          </div>
        </div>

        <div className="relative mt-3 overflow-hidden rounded-xl border border-slate-800">
          <button type="button" onClick={() => setPicker(true)} className="block w-full" aria-label="Drop the pin on a full map">
            <BarangayMiniMap barangay={validBarangay?.name ?? ""} lat={f.lat} lng={f.lng} height={170} pinColor={SEVERITY_COLOR[level]} />
          </button>
          <div className="absolute right-2.5 top-2.5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={useMyLocation}
              disabled={geo.state === "busy"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900/90 px-3 py-1.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <LocateFixed size={15} aria-hidden /> {geo.state === "busy" ? "Locating…" : "Use my location"}
            </button>
            <button
              type="button"
              onClick={() => setPicker(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900/90 px-3 py-1.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              <Crosshair size={15} aria-hidden /> Drop pin
            </button>
          </div>
          {!validBarangay && f.lat == null && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center pt-6 text-sm font-semibold text-slate-400 [text-shadow:0_1px_4px_#0b1220]">
              Pick a barangay, use your location, or drop a pin
            </div>
          )}
          <div className="absolute bottom-2.5 left-2.5 flex max-w-[calc(100%-1.25rem)] items-center gap-2 rounded-lg border border-slate-600 bg-slate-900/90 px-2.5 py-1.5 text-[0.8rem] font-semibold">
            {f.lat != null && f.lng != null ? (
              <>
                <Check size={14} strokeWidth={2.8} className="shrink-0 text-[#53c556]" aria-hidden />
                <span className="truncate">{geo.state === "ok" ? geo.text : `Pin set · ${f.lat.toFixed(4)}, ${f.lng.toFixed(4)}`}</span>
                <button type="button" onClick={() => { set("lat", null); set("lng", null); setGeo({ state: "idle" }); }} className="ml-1 text-slate-400 hover:text-white" aria-label="Remove pin">
                  <X size={14} />
                </button>
              </>
            ) : (
              <span className="text-slate-400">No exact pin (optional)</span>
            )}
          </div>
        </div>
        {geo.state === "error" && <p className="mt-2 text-sm font-semibold text-amber-300">{geo.text}</p>}
      </Step>

      <Step n={3} title="Response">
        <Label>Responding units · pick all that apply</Label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Responding units">
          {RESPONDING_UNITS.map((u) => {
            const on = f.units.includes(u);
            return (
              <button key={u} type="button" aria-pressed={on} onClick={() => set("units", toggleUnit(f.units, u))} className={chip(on)}>
                {u}
              </button>
            );
          })}
        </div>
        <div className="mt-3">
          <Label>Status</Label>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Status">
            {(isEdit && f.status === "Closed" ? [...OPEN_STATUSES, "Closed"] : [...OPEN_STATUSES]).map((s) => (
              <button key={s} type="button" role="radio" aria-checked={f.status === s} onClick={() => set("status", s)} className={chip(f.status === s)}>
                {s === "Closed" ? "Resolved" : s}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3">
          <Label htmlFor="responder">Team or vehicle (optional)</Label>
          <input id="responder" value={f.responder} onChange={(e) => set("responder", e.target.value)} placeholder="e.g. Medic Alpha, BFP Truck #3" className={field} />
        </div>
      </Step>

      <div>
        <div className="mb-2 text-[0.72rem] font-bold uppercase tracking-[0.06em] text-slate-400">Optional · add now or later</div>
        <div className="flex flex-col gap-2">
          <Optional title="Casualties & evacuation" summary={casualtySummary} open={open.casualties} onToggle={() => setOpen((o) => ({ ...o, casualties: !o.casualties }))}>
            <div className="grid grid-cols-3 gap-3">
              <NumberField id="injured" label="Injured" value={f.injured} onChange={(v) => set("injured", v)} />
              <NumberField id="missing" label="Missing" value={f.missing} onChange={(v) => set("missing", v)} />
              <NumberField id="dead" label="Dead" value={f.dead} onChange={(v) => set("dead", v)} />
              <NumberField id="evacFamilies" label="Evac. families" value={f.evacFamilies} onChange={(v) => set("evacFamilies", v)} />
              <NumberField id="evacIndividuals" label="Evac. individuals" value={f.evacIndividuals} onChange={(v) => set("evacIndividuals", v)} />
            </div>
          </Optional>
          <Optional title="Caller details" summary={f.callerName} open={open.caller} onToggle={() => setOpen((o) => ({ ...o, caller: !o.caller }))}>
            <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_0.6fr]">
              <div>
                <Label htmlFor="callerName">Name</Label>
                <input id="callerName" value={f.callerName} onChange={(e) => set("callerName", e.target.value)} placeholder="e.g. Juan Dela Cruz" className={field} autoComplete="off" />
              </div>
              <div>
                <Label htmlFor="callerPhone">Phone</Label>
                <input id="callerPhone" type="tel" value={f.callerPhone} onChange={(e) => set("callerPhone", e.target.value)} placeholder="0917-123-4567" className={field} autoComplete="off" />
              </div>
              <div>
                <Label htmlFor="callerAge">Age</Label>
                <input
                  id="callerAge"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={f.callerAge}
                  onChange={(e) => set("callerAge", e.target.value === "" ? "" : Math.max(0, Number(e.target.value)))}
                  className={field}
                />
              </div>
            </div>
          </Optional>
          <Optional
            title="Time & notes"
            summary={timeEdited && Number.isFinite(fromManilaInput(f.occurredAt)) ? fmt(fromManilaInput(f.occurredAt), "MMM D, h:mm A") : "happened just now"}
            open={open.notes}
            onToggle={() => setOpen((o) => ({ ...o, notes: !o.notes }))}
          >
            <div className="grid gap-3">
              <div className="sm:max-w-xs">
                <Label htmlFor="occurredAt">When it happened (Manila time)</Label>
                <input
                  id="occurredAt"
                  type="datetime-local"
                  value={f.occurredAt}
                  onChange={(e) => {
                    set("occurredAt", e.target.value);
                    setTimeEdited(true);
                  }}
                  className={field}
                />
              </div>
              <div>
                <Label htmlFor="details">Notes / first actions</Label>
                <textarea id="details" rows={4} value={f.details} onChange={(e) => set("details", e.target.value)} placeholder="What responders did, updates, anything else…" className={`${field} resize-y`} />
              </div>
            </div>
          </Optional>
        </div>
      </div>

      {errors.submit && (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-rose-300" role="alert">
          <CircleAlert size={15} aria-hidden /> {errors.submit}
        </p>
      )}

      <div className="sticky bottom-[4.9rem] z-20 -mx-4 flex items-center gap-3 border-t border-slate-800 bg-slate-900/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:pb-0 lg:backdrop-blur-none">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#338ced] px-6 text-base font-extrabold text-white hover:bg-[#2b7fd8] disabled:opacity-60 lg:flex-none"
        >
          <Check size={19} strokeWidth={2.8} aria-hidden />
          {submitting ? "Saving…" : isEdit ? "Save changes" : "Log incident"}
        </button>
        <span className="hidden text-xs text-slate-500 lg:inline">or press Ctrl + Enter</span>
        {isEdit ? (
          <button type="button" onClick={() => router.push(returnTo)} className="ml-auto rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-bold text-slate-300 hover:bg-slate-800">
            Cancel
          </button>
        ) : (
          <button type="button" onClick={reset} className="ml-auto rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-bold text-slate-300 hover:bg-slate-800">
            Clear form
          </button>
        )}
      </div>

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-[#0aac23]/50 bg-slate-900 px-4 py-3 font-bold shadow-2xl lg:bottom-8" role="status">
          <Check size={18} className="text-[#53c556]" strokeWidth={2.8} aria-hidden /> {toast}
        </div>
      )}

      {picker && (
        <LocationPickerMap
          lat={f.lat}
          lng={f.lng}
          onChange={(lat, lng) => {
            const found = barangayAt(lat, lng);
            setF((prev) => ({ ...prev, lat, lng, barangay: prev.barangay && BARANGAYS.some((b) => b.name === prev.barangay) ? prev.barangay : found ?? prev.barangay }));
            setGeo({ state: "idle" });
          }}
          onClose={() => setPicker(false)}
        />
      )}
    </form>
  );
}
