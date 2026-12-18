"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheckBig, Clock, MapPin, Siren } from "lucide-react";
import type { Incident } from "../actions";
import { SeverityLabel } from "@/components/severity";
import { NEW_WINDOW_MS, OVERDUE_MS, formatDuration, isOpen, severityRank } from "@/lib/incidents";

const PAGE_MS = 10_000;

/** Open incidents, most severe first, then newest. Pages through on its own when they don't all fit. */
export function LiveIncidents({ incidents, now }: { incidents: Incident[]; now: number }) {
  const open = incidents
    .filter(isOpen)
    .sort((a, b) => severityRank(b.severity) - severityRank(a.severity) || b.created_at - a.created_at);

  const hasOpen = open.length > 0;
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
  }, [hasOpen]);

  const pages = Math.max(1, Math.ceil(open.length / perPage));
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

  const shown = open.slice(current * perPage, current * perPage + perPage);

  return (
    <section className="wall-panel flex flex-col min-h-0 overflow-hidden">
      <header className="flex items-center justify-between px-5 pt-3.5 pb-2.5">
        <h2 className="wall-h flex items-center gap-2.5">
          <Siren size="1.15em" className="text-slate-400" aria-hidden />
          Live incidents
          <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-[0.95rem] tracking-normal text-white tabular-nums">{open.length}</span>
        </h2>
        <div className="flex items-center gap-3 text-sm font-semibold text-slate-400">
          {pages > 1 && (
            <span className="flex items-center gap-1.5" aria-label={`Page ${current + 1} of ${pages}`}>
              {Array.from({ length: pages }, (_, i) => (
                <span key={i} className={`h-1.5 rounded-full transition-all ${i === current ? "w-5 bg-slate-200" : "w-1.5 bg-slate-600"}`} />
              ))}
            </span>
          )}
          <span>Most severe first · time open</span>
        </div>
      </header>

      <div ref={listRef} className="flex-1 min-h-0 overflow-hidden">
        {!hasOpen ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
            <CircleCheckBig size={40} className="text-[#0aac23]" aria-hidden />
            <span className="text-xl font-bold text-slate-200">No open incidents</span>
            <span className="text-sm">New incidents appear here as soon as they are logged.</span>
          </div>
        ) : (
          shown.map((inc, i) => {
            const age = now ? now - inc.created_at : 0;
            const isNew = now > 0 && age < NEW_WINDOW_MS;
            const overdue = age >= OVERDUE_MS;
            return (
              <div
                key={inc.id}
                ref={i === 0 ? rowRef : undefined}
                className={`grid h-[4.3rem] grid-cols-[8rem_1fr_6.5rem_5.5rem] items-center gap-3.5 border-t border-slate-400/15 px-5 ${
                  isNew ? "bg-gradient-to-r from-[#338ced]/15 to-transparent" : ""
                }`}
              >
                <SeverityLabel severity={inc.severity} iconSize={18} className="text-base" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 truncate text-lg font-bold">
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
                    <span className="shrink-0">{inc.status}</span>
                  </div>
                </div>
                <span className="truncate rounded-md border border-slate-400/30 px-2 py-0.5 text-center text-[0.8rem] font-extrabold text-slate-300">
                  {inc.responding_unit && inc.responding_unit !== "None" ? inc.responding_unit : "—"}
                </span>
                <span
                  className={`flex items-center justify-end gap-1 whitespace-nowrap text-right text-[1.05rem] font-extrabold tabular-nums ${
                    overdue ? "text-[#fbb315]" : ""
                  }`}
                  title={overdue ? "Open for over an hour" : undefined}
                >
                  {overdue && <Clock size={15} strokeWidth={2.4} aria-hidden />}
                  {now ? formatDuration(age) : ""}
                </span>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
