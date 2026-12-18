"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fmt } from "@/lib/time";
import { Check, Clock, MapPin, MessageSquarePlus, Pencil, Search } from "lucide-react";
import { getIncidentBoard, resolveIncident, type BoardData, type Incident } from "../actions";
import { SeverityIcon, SeverityLabel } from "@/components/severity";
import { useNow } from "@/lib/use-now";
import { NEW_WINDOW_MS, OPEN_STATUSES, OVERDUE_MS, SEVERITY_LEVELS, formatDuration, severityLevel, severityRank, type SeverityLevel } from "@/lib/incidents";
import { UpdateIncidentDialog } from "./update-incident-dialog";

type Sort = "severity" | "newest" | "oldest";
const REFRESH_MS = 15_000;

function lastNote(details: string) {
  const lines = details.split("\n").map((l) => l.trim()).filter(Boolean);
  return lines[lines.length - 1] ?? "";
}

function Stepper({ status }: { status: string }) {
  const current = OPEN_STATUSES.indexOf(status as (typeof OPEN_STATUSES)[number]);
  return (
    <ol className="mt-3 flex items-center" aria-label={`Status: ${status}`}>
      {OPEN_STATUSES.map((s, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo";
        return (
          <li key={s} className={`flex items-center ${i ? "flex-1" : ""}`}>
            {i > 0 && <span className={`mx-1.5 h-0.5 min-w-3 flex-1 ${i <= current ? "bg-slate-500" : "bg-slate-700"}`} aria-hidden />}
            <span
              className={`flex items-center gap-1.5 whitespace-nowrap text-[0.72rem] font-bold ${
                state === "current" ? "text-white" : state === "done" ? "text-slate-300" : "text-slate-500"
              }`}
              aria-current={state === "current" ? "step" : undefined}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full border-2 ${
                  state === "current"
                    ? "border-[#338ced] bg-[#338ced] shadow-[0_0_0_3px_rgba(51,140,237,.3)]"
                    : state === "done"
                      ? "border-slate-500 bg-slate-500"
                      : "border-slate-600"
                }`}
                aria-hidden
              />
              <span className={state === "current" ? "" : "hidden sm:inline"}>{s}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function IncidentCard({
  incident,
  now,
  eventName,
  editHref,
  confirming,
  onResolveClick,
  onUpdate,
}: {
  incident: Incident;
  now: number;
  eventName?: string;
  editHref: string;
  confirming: boolean;
  onResolveClick: () => void;
  onUpdate: () => void;
}) {
  const open = incident.status !== "Closed";
  const age = now ? now - incident.created_at : 0;
  const isNew = open && now > 0 && age < NEW_WINDOW_MS;
  const overdue = open && age >= OVERDUE_MS;
  const note = lastNote(incident.details);

  return (
    <article className={`rounded-2xl border border-slate-800 bg-[#131d33] p-4 ${overdue ? "shadow-[inset_3px_0_0_#fbb315]" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 items-center gap-2.5">
          <SeverityLabel severity={incident.severity} iconSize={16} className="text-sm" />
          {isNew && <span className="rounded-md border border-[#338ced]/50 bg-[#338ced]/15 px-1.5 text-[0.65rem] font-extrabold tracking-widest text-[#9dc8f7]">NEW</span>}
          <span className="truncate text-sm font-semibold text-slate-400">{incident.type}</span>
        </div>
        <span className={`flex items-center gap-1.5 text-sm font-extrabold tabular-nums ${overdue ? "text-[#fbb315]" : "text-slate-200"}`}>
          <Clock size={14} strokeWidth={2.4} aria-hidden />
          {open ? `Open ${formatDuration(age)}` : `Resolved ${incident.resolved_at ? fmt(incident.resolved_at, "MMM D, h:mm A") : ""}`}
        </span>
      </div>
      <h3 className="mt-1.5 text-[1.05rem] font-bold leading-snug">{incident.name}</h3>
      <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-400">
        <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden />
        <span>
          {incident.barangay}
          {incident.location ? ` · ${incident.location}` : ""}
          {incident.responding_unit && incident.responding_unit !== "None" ? ` · ${incident.responding_unit} responding` : ""}
          {eventName ? ` · ${eventName}` : ""}
        </span>
      </p>
      {open && <Stepper status={incident.status} />}
      {note && <p className="mt-3 line-clamp-2 border-l-2 border-slate-700 pl-2.5 text-[0.85rem] italic text-slate-400">{note}</p>}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        {open && (
          <button
            type="button"
            onClick={onResolveClick}
            className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-bold sm:flex-none ${
              confirming ? "bg-[#0aac23] text-white" : "bg-[#338ced] text-white hover:bg-[#2b7fd8]"
            }`}
          >
            <Check size={16} strokeWidth={2.8} aria-hidden />
            {confirming ? "Tap again to resolve" : "Resolve"}
          </button>
        )}
        <button type="button" onClick={onUpdate} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-600 bg-[#162039] px-3.5 text-sm font-bold hover:bg-slate-800 sm:flex-none">
          <MessageSquarePlus size={16} aria-hidden /> {open ? "Add update" : "Reopen / note"}
        </button>
        <Link href={editHref} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-bold text-slate-300 hover:bg-slate-800">
          <Pencil size={15} aria-hidden /> Edit
        </Link>
        <span className="ml-auto text-xs text-slate-500">
          Logged by <b className="text-slate-400">{incident.call_taker}</b> · {fmt(incident.created_at, "MMM D, h:mm A")}
        </span>
      </div>
    </article>
  );
}

export function IncidentBoard({ initial, variant }: { initial: BoardData; variant: "side" | "page" }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["board"], queryFn: () => getIncidentBoard(), initialData: initial, refetchInterval: REFRESH_MS });
  const now = useNow(30_000);
  const [tab, setTab] = useState<"active" | "resolved">("active");
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState<SeverityLevel | "All">("All");
  const [sort, setSort] = useState<Sort>("severity");
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [updating, setUpdating] = useState<Incident | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (confirmId == null) return;
    const id = setTimeout(() => setConfirmId(null), 4000);
    return () => clearTimeout(id);
  }, [confirmId]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const eventNames = useMemo(() => Object.fromEntries(data.sessions.map((s) => [s.id, s.name])), [data.sessions]);
  const source = tab === "active" ? data.active : data.resolved;
  const multipleEvents = new Set(source.map((i) => i.session_id)).size > 1;

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return source
      .filter((i) => severity === "All" || severityLevel(i.severity) === severity)
      .filter((i) => !q || [i.name, i.barangay, i.location, i.type, i.responding_unit, i.call_taker].some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) =>
        sort === "severity"
          ? severityRank(b.severity) - severityRank(a.severity) || b.created_at - a.created_at
          : sort === "newest"
            ? b.created_at - a.created_at
            : a.created_at - b.created_at
      );
  }, [source, search, severity, sort]);

  async function refreshAll(message: string) {
    setToast(message);
    await queryClient.invalidateQueries();
    router.refresh();
  }

  async function onResolveClick(id: number) {
    if (confirmId !== id) {
      setConfirmId(id);
      return;
    }
    setConfirmId(null);
    try {
      await resolveIncident(id);
      await refreshAll("Incident resolved");
    } catch {
      setToast("Couldn't resolve. Try again.");
    }
  }

  const tabBtn = (key: "active" | "resolved", label: string, count: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      onClick={() => setTab(key)}
      className={`rounded-lg px-3.5 py-2 text-[0.95rem] font-bold ${tab === key ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"}`}
    >
      {label} <span className="tabular-nums">{count}</span>
    </button>
  );

  return (
    <section className={`flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 ${variant === "side" ? "max-h-[calc(100vh-6.5rem)]" : ""}`}>
      <div className="flex flex-col gap-3 border-b border-slate-800 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1" role="tablist" aria-label="Incidents">
            {tabBtn("active", "Active", data.active.length)}
            {tabBtn("resolved", "Resolved", data.resolved.length)}
          </div>
          <label className="relative min-w-0 flex-1 sm:max-w-xs">
            <span className="sr-only">Search incidents</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search incident, barangay, unit…"
              className="w-full rounded-xl border border-slate-700 bg-[#0b1326] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-[#338ced] focus:outline-none"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(["All", ...SEVERITY_LEVELS] as const).map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => setSeverity(lv)}
              aria-pressed={severity === lv}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.8rem] font-semibold ${
                severity === lv ? "border-[#338ced] bg-[#338ced]/15 text-white" : "border-slate-700 text-slate-300 hover:bg-slate-800/60"
              }`}
            >
              {lv !== "All" && <SeverityIcon level={lv} size={14} />}
              {lv}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-[0.8rem] font-semibold text-slate-400">
            Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded-lg border border-slate-700 bg-[#0b1326] px-2 py-1.5 text-[0.8rem] text-slate-200">
              <option value="severity">Most severe</option>
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
            </select>
          </label>
        </div>
      </div>

      <div className={`flex flex-col gap-3 p-3 sm:p-4 ${variant === "side" ? "min-h-0 overflow-y-auto" : "xl:grid xl:grid-cols-2 xl:items-start"}`}>
        {shown.length === 0 && (
          <p className="py-10 text-center text-sm italic text-slate-500 xl:col-span-2">
            {source.length === 0 ? (tab === "active" ? "No open incidents right now." : "Nothing resolved yet in the active events.") : "No incidents match the search."}
          </p>
        )}
        {shown.map((inc) => (
          <IncidentCard
            key={inc.id}
            incident={inc}
            now={now}
            eventName={multipleEvents && inc.session_id ? eventNames[inc.session_id] ?? `Closed event #${inc.session_id}` : undefined}
            editHref={`/admin?edit=${inc.id}${variant === "page" ? "&from=incidents" : ""}`}
            confirming={confirmId === inc.id}
            onResolveClick={() => onResolveClick(inc.id)}
            onUpdate={() => setUpdating(inc)}
          />
        ))}
      </div>

      {updating && (
        <UpdateIncidentDialog
          incident={updating}
          now={now}
          onClose={() => setUpdating(null)}
          onSaved={(message) => {
            setUpdating(null);
            void refreshAll(message);
          }}
        />
      )}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-[#0aac23]/50 bg-slate-900 px-4 py-3 font-bold shadow-2xl lg:bottom-8" role="status">
          <Check size={18} className="text-[#53c556]" strokeWidth={2.8} aria-hidden /> {toast}
        </div>
      )}
    </section>
  );
}
