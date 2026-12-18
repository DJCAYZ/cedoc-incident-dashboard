"use client";

import { useCallback, useEffect, useState } from "react";
import { fmt } from "@/lib/time";
import { ChevronRight, Phone, ShieldCheck, X } from "lucide-react";
import type { Preparedness } from "../actions";

const AUTO_CLOSE_S = 30;

function DirectivesDialog({ eventName, directives, onClose }: { eventName: string; directives: Preparedness[]; onClose: () => void }) {
  const [left, setLeft] = useState(AUTO_CLOSE_S);

  useEffect(() => {
    const id = setInterval(() => setLeft((s) => s - 1), 1000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearInterval(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (left <= 0) onClose();
  }, [left, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/65 p-6 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="directives-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-[70rem] flex-col rounded-[1.25rem] border border-slate-400/30 bg-slate-900/[.97] px-7 pt-6 pb-5 shadow-[0_30px_80px_rgba(0,0,0,.6)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-400/15 pb-4">
          <h2 id="directives-title" className="flex items-center gap-3 text-[1.75rem] font-black">
            <ShieldCheck size={28} color="#fbb315" aria-hidden />
            Preparedness directives
            <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-lg tabular-nums">{directives.length}</span>
          </h2>
          <div className="flex items-center gap-4">
            <span className="text-[0.95rem] font-semibold text-slate-400">
              {eventName} · closes by itself in {left} s
            </span>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-400/30 bg-slate-800 px-4 py-2 text-base font-bold hover:bg-slate-700"
              autoFocus
            >
              <X size={18} aria-hidden /> Close
            </button>
          </div>
        </div>
        <ol className="min-h-0 overflow-y-auto">
          {directives.map((d, i) => (
            <li key={d.id} className="grid grid-cols-[2.9rem_1fr_auto] items-start gap-4 border-b border-slate-400/15 px-1 py-4">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-[#fbb315]/45 bg-[#fbb315]/10 text-lg font-black text-[#fbb315]">
                {i + 1}
              </span>
              <div className="min-w-0">
                <h3 className="text-[1.3rem] font-extrabold">{d.title}</h3>
                <p className="mt-1 whitespace-pre-line text-[1.05rem] leading-relaxed text-slate-300">{d.description}</p>
              </div>
              <span className="mt-1 whitespace-nowrap text-sm font-semibold text-slate-400">Issued {fmt(d.created_at, "MMM D, h:mm A")}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-slate-500">Directives are added and edited by CEDOC admins under Event setup.</p>
      </div>
    </div>
  );
}

/** Bottom bar: latest directives + hotlines. "View all" opens the full list. */
export function DirectivesBar({ eventName, directives }: { eventName: string; directives: Preparedness[] }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const latest = [...directives].reverse().slice(0, 3);
  const more = directives.length - latest.length;

  return (
    <>
      <footer className="wall-panel flex items-center justify-between gap-6 px-5">
        <div className="flex min-w-0 items-center gap-3 text-[1.02rem] font-semibold text-slate-200">
          <ShieldCheck size={18} color="#fbb315" className="shrink-0" aria-hidden />
          <b className="shrink-0 text-[0.82rem] tracking-[0.08em] text-[#fbb315]">DIRECTIVES</b>
          {directives.length === 0 ? (
            <span className="text-slate-500">No directives for this event yet.</span>
          ) : (
            <>
              <span className="shrink-0 rounded-md bg-slate-800 px-2 py-px text-[0.8rem] tabular-nums">{directives.length}</span>
              <span className="min-w-0 truncate">
                {latest.map((d, i) => (
                  <span key={d.id}>
                    {i > 0 && <span className="mx-2 text-slate-500">•</span>}
                    {d.title}
                  </span>
                ))}
                {more > 0 && <span className="ml-2 text-slate-500">• +{more} more</span>}
              </span>
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#fbb315]/55 bg-[#fbb315]/10 px-2.5 py-1 text-sm font-extrabold text-[#fbb315] hover:bg-[#fbb315]/20"
              >
                View all directives <ChevronRight size={16} strokeWidth={2.6} aria-hidden />
              </button>
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-5 font-extrabold">
          <Phone size={17} className="text-slate-400" aria-hidden />
          <span>
            <span className="mr-1.5 font-semibold text-slate-400">CDRRMD / EMS</span>137-135
          </span>
          <span>
            <span className="mr-1.5 font-semibold text-slate-400">Hotline</span>160-165
          </span>
        </div>
      </footer>
      {open && <DirectivesDialog eventName={eventName} directives={directives} onClose={close} />}
    </>
  );
}
