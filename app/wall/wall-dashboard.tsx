"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { fmt } from "@/lib/time";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  ChevronDown,
  Clock,
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Radio,
  UserCog,
  X,
} from "lucide-react";
import { getDashboardData, type DashboardData, type Session } from "../actions";
import { logout } from "../login/actions";
import { useNow } from "@/lib/use-now";
import { SEVERITY_COLOR, formatDuration, isOpen, severityLevel, NEW_WINDOW_MS, OVERDUE_MS, type SeverityLevel } from "@/lib/incidents";
import { SeverityLabel } from "@/components/severity";
import { LiveIncidents } from "./live-incidents";
import { ResourcesPanel } from "./resources-panel";
import { DirectivesBar } from "./directives";
import { AlertBadge } from "./alert-badge";
import { BARANGAY_RAMP } from "./wall-ramp";
import wallBackground from "./mmff-52-bg.webp";

const WallMap = dynamic(() => import("./wall-map"), { ssr: false });
const FullMap = dynamic(() => import("../incident-map").then((m) => m.IncidentMap), { ssr: false });

const REFRESH_MS = 10_000;
const STALE_AFTER_MS = 45_000;
const EVENT_KEY = "cedoc-wall-event";

type WallUser = { display_name: string; role: "admin" | "encoder" };

export function WallDashboard({ sessions, user }: { sessions: Session[]; user: WallUser }) {
  const [sessionId, setSessionId] = useState(sessions[0].id);
  // Remember which event this screen shows.
  useEffect(() => {
    const saved = Number(localStorage.getItem(EVENT_KEY));
    if (saved && sessions.some((s) => s.id === saved)) {
      const t = setTimeout(() => setSessionId(saved), 0);
      return () => clearTimeout(t);
    }
  }, [sessions]);
  const chooseSession = (id: number) => {
    setSessionId(id);
    localStorage.setItem(EVENT_KEY, String(id));
  };
  const session = sessions.find((s) => s.id === sessionId) ?? sessions[0];

  const query = useQuery({
    queryKey: ["dashboard", session.id],
    queryFn: () => getDashboardData(session.id),
    refetchInterval: REFRESH_MS,
    staleTime: 5_000,
  });
  const now = useNow(30_000);
  const [fullMap, setFullMap] = useState(false);
  const data = query.data;

  return (
    <div className="wall-root relative flex min-h-screen flex-col gap-4 p-3 text-white lg:fixed lg:inset-0 lg:grid lg:min-h-0 lg:grid-rows-[4.25rem_7.4rem_minmax(0,1fr)_3.1rem] lg:px-6 lg:py-5">
      <div className="wall-bg" style={{ backgroundImage: `url(${wallBackground.src})` }} aria-hidden />
      <div className="wall-scrim" aria-hidden />

      {/* z-30: each blurred panel is its own layer, so the header must sit above the panels after it or its Menu dropdown hides behind them. */}
      <header className="wall-panel relative z-30 flex flex-wrap items-center justify-between gap-3 px-5 py-2">
        <div className="flex min-w-0 items-center gap-5">
          <Link href="/" className="flex items-center gap-3 text-[1.9rem] font-black tracking-[0.18em]">
            <span className="h-3 w-3 rounded-full bg-[#dc3c3d] shadow-[0_0_0_6px_rgba(220,60,61,.18)]" aria-hidden />
            CEDOC
          </Link>
          <EventPicker sessions={sessions} session={session} onChange={chooseSession} />
          {data && <AlertBadge level={data.session.alert_level} />}
          <span className="hidden truncate text-[0.95rem] font-semibold text-slate-400 xl:inline">
            Event started {fmt(session.started_at, "MMM D, h:mm A")}
          </span>
        </div>
        <div className="flex items-center gap-5">
          <LiveStatus updatedAt={query.dataUpdatedAt} failed={query.isError} />
          <WallClock />
          <WallMenu user={user} onFullMap={() => setFullMap(true)} />
        </div>
      </header>

      {!data ? (
        <div className="wall-panel grid place-items-center text-xl text-slate-300 lg:row-span-3">
          {query.isError ? "Couldn't load the dashboard. Retrying…" : query.isFetched ? "This event no longer exists." : "Loading the dashboard…"}
        </div>
      ) : (
        <WallBody data={data} now={now} onFullMap={() => setFullMap(true)} />
      )}

      {fullMap && (
        <div className="fixed inset-3 z-40 flex flex-col gap-3 rounded-2xl border border-slate-400/30 bg-slate-950/95 p-3 backdrop-blur" role="dialog" aria-label="Full map">
          <div className="flex items-center justify-between px-2">
            <h2 className="wall-h flex items-center gap-2">
              <MapIcon size={18} aria-hidden /> Full map · {session.name}
            </h2>
            <button
              type="button"
              onClick={() => setFullMap(false)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-400/30 bg-slate-800 px-4 py-2 font-bold hover:bg-slate-700"
            >
              <X size={18} aria-hidden /> Close
            </button>
          </div>
          <div className="flex min-h-0 flex-1">
            <FullMap session={session} />
          </div>
        </div>
      )}
    </div>
  );
}

function WallBody({ data, now, onFullMap }: { data: DashboardData; now: number; onFullMap: () => void }) {
  return (
    <>
      <KpiTiles data={data} now={now} />
      <div className="grid min-h-0 gap-4 lg:grid-cols-[1.32fr_1fr]">
        <section className="wall-panel wall-panel-map relative h-[70vh] min-h-0 overflow-hidden lg:h-auto">
          <div className="absolute inset-0 z-0">
            <WallMap incidents={data.incidents} now={now} />
          </div>
          <div className="pointer-events-none absolute left-4 right-4 top-3.5 z-10 flex items-center justify-between">
            <h2 className="wall-h flex items-center gap-2 [text-shadow:0_1px_6px_rgba(2,6,23,.9)]">
              <MapIcon size={17} className="text-slate-400" aria-hidden /> San Juan City · live map
            </h2>
            <button
              type="button"
              onClick={onFullMap}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-400/30 bg-slate-900/85 px-3 py-1.5 text-sm font-bold text-slate-200 hover:bg-slate-800"
            >
              <MapIcon size={15} aria-hidden /> Open full map
            </button>
          </div>
          <MapLegend />
        </section>
        <div className="grid min-h-0 gap-4 lg:grid-rows-[minmax(0,1fr)_auto]">
          <LiveIncidents incidents={data.incidents} now={now} />
          <ResourcesPanel data={data} />
        </div>
      </div>
      <DirectivesBar eventName={data.session.name} directives={data.preparedness} />
    </>
  );
}

function Tile({ label, value, sub, valueClass = "", children }: { label: string; value?: ReactNode; sub?: ReactNode; valueClass?: string; children?: ReactNode }) {
  return (
    <div className="wall-panel flex min-w-0 flex-col justify-center px-5 py-3">
      <div className="truncate text-[0.85rem] font-extrabold uppercase tracking-[0.12em] text-slate-400">{label}</div>
      {children ?? <div className={`truncate text-[3.4rem] font-black leading-[1.05] tabular-nums ${valueClass}`}>{value}</div>}
      {sub && <div className="truncate text-[0.9rem] font-semibold text-slate-400">{sub}</div>}
    </div>
  );
}

function KpiTiles({ data, now }: { data: DashboardData; now: number }) {
  const { incidents } = data;
  const open = incidents.filter(isOpen);
  const bySeverity = (level: SeverityLevel) => open.filter((i) => severityLevel(i.severity) === level).length;
  const critical = bySeverity("Critical");
  const high = bySeverity("High");
  const recent = now ? incidents.filter((i) => now - i.created_at < NEW_WINDOW_MS) : [];
  const latest = incidents[0];
  const resolved = incidents.length - open.length;
  const injured = incidents.reduce((s, i) => s + i.casualties_injured, 0);
  const injuredIn = incidents.filter((i) => i.casualties_injured > 0).length;
  const missing = incidents.reduce((s, i) => s + i.casualties_missing, 0);
  const missingIn = incidents.filter((i) => i.casualties_missing > 0).length;
  const oldest = open.reduce<typeof open[number] | undefined>((o, i) => (!o || i.created_at < o.created_at ? i : o), undefined);
  const oldestAge = oldest && now ? now - oldest.created_at : 0;
  const evacuated = incidents.reduce((s, i) => s + i.evacuated_individuals, 0);
  const families = incidents.reduce((s, i) => s + i.evacuated_families, 0);
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

  return (
    <div className={`grid grid-cols-2 gap-4 sm:grid-cols-3 ${data.isWaterEvent ? "lg:grid-cols-[repeat(6,1fr)_1.3fr]" : "lg:grid-cols-[repeat(5,1fr)_1.3fr]"}`}>
      <Tile
        label="Active incidents"
        value={open.length}
        sub={open.length ? [critical && `${critical} critical`, high && `${high} high`].filter(Boolean).join(" · ") || "none critical or high" : "all clear"}
      />
      <Tile label="New · last hour" value={recent.length} sub={latest ? `latest at ${fmt(latest.created_at, "h:mm A")}` : "nothing logged yet"} />
      <Tile label="Resolved" value={resolved} sub={`of ${incidents.length} logged this event`} />
      <Tile label="Injured" value={injured} sub={injured ? `in ${plural(injuredIn, "incident")}` : "none reported"} />
      <Tile label="Missing" value={missing} sub={missing ? `in ${plural(missingIn, "incident")}` : "none reported"} />
      {data.isWaterEvent && <Tile label="Evacuated" value={evacuated} sub={`${families} ${families === 1 ? "family" : "families"}`} />}
      <Tile
        label="Longest open"
        valueClass="!text-[2.75rem]"
        value={oldest ? formatDuration(oldestAge) : "—"}
        sub={
          oldest ? (
            <span className={`flex items-center gap-1.5 ${oldestAge >= OVERDUE_MS ? "text-[#fbb315]" : ""}`}>
              {oldestAge >= OVERDUE_MS && <Clock size={15} strokeWidth={2.4} aria-hidden />}
              {oldest.type} · {oldest.barangay}
            </span>
          ) : (
            "no open incidents"
          )
        }
      />
    </div>
  );
}

function MapLegend() {
  return (
    <div className="absolute bottom-4 left-4 z-10 flex gap-6 rounded-xl border border-slate-400/15 bg-slate-900/95 px-3.5 py-3">
      <div>
        <h4 className="mb-2 text-[0.72rem] font-bold uppercase tracking-[0.1em] text-slate-400">Incidents this event, per barangay</h4>
        <div className="flex gap-[3px]">
          {BARANGAY_RAMP.map((c, i) => (
            <div key={c} className="w-[2.1rem] text-center text-xs font-bold text-slate-300">
              <span className={`mb-1 block h-3 rounded-[3px] ${i === 0 ? "border border-slate-700" : ""}`} style={{ background: c }} />
              {i === 4 ? "4+" : i}
            </div>
          ))}
        </div>
      </div>
      <div>
        <h4 className="mb-2 text-[0.72rem] font-bold uppercase tracking-[0.1em] text-slate-400">Active incidents</h4>
        <div className="flex gap-3.5 text-[0.82rem]">
          {(Object.keys(SEVERITY_COLOR) as SeverityLevel[]).map((s) => (
            <SeverityLabel key={s} severity={s} iconSize={15} />
          ))}
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
          <svg width="22" height="16" aria-hidden>
            <circle cx="11" cy="8" r="7" fill="none" stroke="#94a3b8" strokeWidth="1.5" />
            <circle cx="11" cy="8" r="3.5" fill="#94a3b8" />
          </svg>
          Ring = new in the last hour
        </div>
      </div>
    </div>
  );
}

function EventPicker({ sessions, session, onChange }: { sessions: Session[]; session: Session; onChange: (id: number) => void }) {
  const label = (
    <>
      <Radio size={18} className="shrink-0 text-slate-400" aria-hidden />
      <span className="truncate">{session.name}</span>
    </>
  );
  if (sessions.length === 1) {
    return <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-slate-400/30 px-4 py-2 text-lg font-bold">{label}</div>;
  }
  return (
    <label className="relative flex min-w-0 items-center gap-2.5 rounded-xl border border-slate-400/30 px-4 py-2 text-lg font-bold hover:bg-slate-800/60">
      {label}
      <ChevronDown size={18} className="shrink-0 text-slate-400" aria-hidden />
      <span className="sr-only">Choose the event to show</span>
      <select
        value={session.id}
        onChange={(e) => onChange(Number(e.target.value))}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {sessions.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function LiveStatus({ updatedAt, failed }: { updatedAt: number; failed: boolean }) {
  const now = useNow(1000);
  if (!now || !updatedAt) return null;
  const age = Math.max(0, Math.round((now - updatedAt) / 1000));
  const stale = failed || now - updatedAt > STALE_AFTER_MS;
  return (
    <div
      className={`flex items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[0.95rem] font-bold ${
        stale ? "border-[#dc3c3d]/60 bg-[#dc3c3d]/10 text-red-200" : "border-[#0aac23]/40 bg-[#0aac23]/10 text-slate-200"
      }`}
      role="status"
    >
      <span className={`h-2.5 w-2.5 rounded-full ${stale ? "bg-[#dc3c3d]" : "bg-[#0aac23]"}`} aria-hidden />
      {stale ? `Connection lost · last update ${formatAgo(age)}` : `Live · updated ${formatAgo(age)}`}
    </div>
  );
}

function formatAgo(seconds: number) {
  return seconds < 60 ? `${seconds} s ago` : `${Math.floor(seconds / 60)} min ago`;
}

function WallClock() {
  const now = useNow(1000);
  if (!now) return <div className="w-[12rem]" />;
  return (
    <div className="text-right leading-none">
      <div className="text-[2.1rem] font-extrabold tabular-nums">{fmt(now, "h:mm:ss A")}</div>
      <div className="mt-1 text-[0.85rem] font-semibold text-slate-400">{fmt(now, "dddd, MMMM D, YYYY")}</div>
    </div>
  );
}

function WallMenu({ user, onFullMap }: { user: WallUser; onFullMap: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const item = "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[0.95rem] font-semibold text-slate-200 hover:bg-slate-800";
  const links = useMemo(
    () => [
      { href: "/admin", label: "Admin portal", icon: LayoutDashboard },
      { href: "/kpi", label: "KPI analytics", icon: BarChart3 },
      ...(user.role === "admin" ? [{ href: "/admin/users", label: "Accounts", icon: UserCog }] : []),
      { href: "/account", label: "Change password", icon: KeyRound },
    ],
    [user.role]
  );

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex items-center gap-2 rounded-xl border border-slate-400/30 px-3 py-2 text-[0.95rem] font-bold text-slate-200 hover:bg-slate-800"
      >
        <Menu size={18} aria-hidden /> Menu
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-64 rounded-xl border border-slate-400/25 bg-slate-900 p-2 shadow-2xl">
          <div className="border-b border-slate-800 px-3 pb-2.5 pt-1">
            <div className="font-bold">{user.display_name}</div>
            <div className={`text-[0.7rem] font-bold uppercase tracking-widest ${user.role === "admin" ? "text-amber-400" : "text-sky-400"}`}>
              {user.role === "admin" ? "CEDOC Admin" : "Encoder"}
            </div>
          </div>
          <button type="button" className={item} onClick={() => { close(); onFullMap(); }}>
            <MapIcon size={17} aria-hidden /> Open full map
          </button>
          {links.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={item} onClick={close}>
              <Icon size={17} aria-hidden /> {label}
            </Link>
          ))}
          <a href="https://sjcrest.netlify.app" target="_blank" rel="noopener noreferrer" className={item} onClick={close}>
            <ExternalLink size={17} aria-hidden /> Simulation
          </a>
          <form action={logout} className="mt-1 border-t border-slate-800 pt-1">
            <button type="submit" className={`${item} text-rose-300`}>
              <LogOut size={17} aria-hidden /> Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
