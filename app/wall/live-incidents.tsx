"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, CircleCheckBig, Clock, MapPin, Siren } from "lucide-react";
import type { Incident } from "../actions";
import { SeverityLabel } from "@/components/severity";
import { fmt } from "@/lib/time";
import { NEW_WINDOW_MS, OVERDUE_MS, formatDuration, isOpen, severityLevel, severityRank } from "@/lib/incidents";

const PAGE_MS = 10_000;
const MAX_DOTS = 8;

const resolvedAt = (i: Incident) => i.resolved_at ?? i.created_at;

/**
 * This event's incidents: open ones first (most severe, then newest), then resolved ones (latest first).
 * The panel never grows: rows that don't fit go on further pages, which turn on their own.
 */
export function LiveIncidents({ incidents, now }: { incidents: Incident[]; now: number }) {
  const open = incidents
    .filter(isOpen)
    .sort((a, b) => severityRank(b.severity) - severityRank(a.severity) || b.created_at - a.created_at);
  const resolved = incidents.filter((i) => !isOpen(i)).sort((a, b) => resolvedAt(b) - resolvedAt(a));
  const rows = [...open, ...resolved];

  const hasRows = rows.length > 0;
  const listRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const [perPage, setPerPage] = useState(7);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const rowH = rowRef.current?.offsetHeight || 64;
      setPerPage(Math.max(1, Math.floor(list.clientHeight / rowH)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [hasRows]);

  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const current = page % pages;

  // A newly logged incident jumps the list back to page 1 (where new and severe ones sort)
  // and restarts the page timer, so it is on screen right away.
  const knownIds = useRef<Set<number> | null>(null);
  const [restart, setRestart] = useState(0);
  const idsKey = open.map((i) => i.id).join(",");
  useEffect(() => {
    const ids = new Set(idsKey ? idsKey.split(",").map(Number) : []);
    const seen = knownIds.current;
    knownIds.current = ids;
    if (seen && [...ids].some((id) => !seen.has(id))) {
      const t = setTimeout(() => {
        setPage(0);
        setRestart((r) => r + 1);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [idsKey]);

  useEffect(() => {
    if (pages <= 1) return;
    const id = setInterval(() => setPage((p) => p + 1), PAGE_MS);
    return () => clearInterval(id);
  }, [pages, restart]);

  // Turning a page by hand also restarts the timer, so the page stays up for a full interval.
  const goTo = (p: number) => {
    setPage(((p % pages) + pages) % pages);
    setRestart((r) => r + 1);
  };

  const shown = rows.slice(current * perPage, current * perPage + perPage);
  const today = now ? fmt(now, "YYYY-MM-DD") : "";

  return (
    <section className="wall-panel flex flex-col min-h-0 overflow-hidden">
      <header className="flex items-center justify-between gap-4 px-5 pt-3.5 pb-2.5">
        <h2 className="wall-h flex min-w-0 items-center gap-2.5">
          <Siren size="1.15em" className="shrink-0 text-slate-400" aria-hidden />
          <span className="shrink-0">Live incidents</span>
          <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-[0.95rem] tracking-normal text-white tabular-nums">{open.length}</span>
          <span className="truncate text-[0.9rem] font-semibold normal-case tracking-normal text-slate-400">
            open · <span className="tabular-nums">{resolved.length}</span> resolved
          </span>
        </h2>
        {pages > 1 ? (
          <div className="flex shrink-0 items-center gap-2.5 text-sm font-semibold text-slate-400">
            <PageButton label="Previous page" onClick={() => goTo(current - 1)}>
              <ChevronLeft size={16} strokeWidth={2.6} aria-hidden />
            </PageButton>
            {pages <= MAX_DOTS && (
              <span className="flex items-center gap-1.5" aria-hidden>
                {Array.from({ length: pages }, (_, i) => (
                  <span key={i} className={`h-1.5 rounded-full transition-all ${i === current ? "w-5 bg-slate-200" : "w-1.5 bg-slate-600"}`} />
                ))}
              </span>
            )}
            <span className="tabular-nums text-slate-300" aria-live="polite">
              {current + 1} / {pages}
            </span>
            <PageButton label="Next page" onClick={() => goTo(current + 1)}>
              <ChevronRight size={16} strokeWidth={2.6} aria-hidden />
            </PageButton>
          </div>
        ) : (
          <span className="shrink-0 text-sm font-semibold text-slate-400">Open first · most severe</span>
        )}
      </header>

      <div ref={listRef} className="flex-1 min-h-0 overflow-hidden">
        {!hasRows ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
            <CircleCheckBig size={40} className="text-[#0aac23]" aria-hidden />
            <span className="text-xl font-bold text-slate-200">No incidents logged yet</span>
            <span className="text-sm">New incidents appear here as soon as they are logged.</span>
          </div>
        ) : (
          shown.map((inc, i) => {
            const done = !isOpen(inc);
            const age = now ? now - inc.created_at : 0;
            const isNew = !done && now > 0 && age < NEW_WINDOW_MS;
            const overdue = !done && age >= OVERDUE_MS;
            const closedAt = resolvedAt(inc);
            return (
              <div
                key={inc.id}
                ref={i === 0 ? rowRef : undefined}
                className={`grid h-[4.3rem] grid-cols-[8rem_1fr_6.5rem_5.5rem] items-center gap-3.5 border-t border-slate-400/15 px-5 ${
                  isNew ? "bg-gradient-to-r from-[#338ced]/15 to-transparent" : done ? "bg-slate-950/25" : ""
                }`}
              >
                {done ? (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-base font-bold text-slate-300">
                    <CircleCheckBig size={18} strokeWidth={2.4} className="shrink-0 text-[#0aac23]" aria-hidden />
                    Resolved
                  </span>
                ) : (
                  <SeverityLabel severity={inc.severity} iconSize={18} className="text-base" />
                )}
                <div className="min-w-0">
                  <div className={`flex items-center gap-2 truncate text-lg font-bold ${done ? "text-slate-300" : ""}`}>
                    {isNew && (
                      <span className="shrink-0 rounded-md border border-[#338ced]/50 bg-[#338ced]/15 px-1.5 py-px text-[0.68rem] font-extrabold uppercase tracking-widest text-[#9dc8f7]">
                        New
                      </span>
                    )}
                    <span className="truncate">{inc.name}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 truncate text-[0.85rem] text-slate-400">
                    <span className="truncate">{inc.type}</span>
                    <span aria-hidden>·</span>
                    <MapPin size={13} className="shrink-0" aria-hidden />
                    <span className="truncate">{inc.barangay}</span>
                    <span aria-hidden>·</span>
                    <span className="shrink-0">{done ? severityLevel(inc.severity) : inc.status}</span>
                  </div>
                </div>
                <span
                  className={`truncate rounded-md border px-2 py-0.5 text-center text-[0.8rem] font-extrabold ${
                    done ? "border-slate-400/20 text-slate-400" : "border-slate-400/30 text-slate-300"
                  }`}
                >
                  {inc.responding_unit && inc.responding_unit !== "None" ? inc.responding_unit : "—"}
                </span>
                {done ? (
                  <span className="text-right leading-tight" title={`Resolved ${fmt(closedAt, "MMM D, h:mm A")}`}>
                    {today && fmt(closedAt, "YYYY-MM-DD") !== today && (
                      <span className="block text-[0.72rem] font-bold text-slate-500">{fmt(closedAt, "MMM D")}</span>
                    )}
                    <span className="block whitespace-nowrap text-[1.05rem] font-extrabold tabular-nums text-slate-400">{fmt(closedAt, "h:mm A")}</span>
                  </span>
                ) : (
                  <span
                    className={`flex items-center justify-end gap-1 whitespace-nowrap text-right text-[1.05rem] font-extrabold tabular-nums ${
                      overdue ? "text-[#fbb315]" : ""
                    }`}
                    title={overdue ? "Open for over an hour" : undefined}
                  >
                    {overdue && <Clock size={15} strokeWidth={2.4} aria-hidden />}
                    {now ? formatDuration(age) : ""}
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

function PageButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-7 w-7 place-items-center rounded-md border border-slate-400/30 text-slate-300 hover:bg-slate-800"
    >
      {children}
    </button>
  );
}
