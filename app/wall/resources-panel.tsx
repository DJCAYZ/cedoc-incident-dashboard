"use client";

import { useEffect, useState, type ReactNode } from "react";
import { fmt } from "@/lib/time";
import { Droplets, MapPin, Users, Waves } from "lucide-react";
import type { DashboardData } from "../actions";
import { SeverityIcon } from "@/components/severity";
import type { SeverityLevel } from "@/lib/incidents";

const ROWS = 3;
const ROW_PAGE_MS = 8_000;
const SLIDE_MS = 12_000;

type Row = { name: string; out: number; total: number };

/** Pages through `rows`, `size` at a time. */
function useRotating<T>(rows: T[], size: number, ms: number) {
  const [tick, setTick] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  useEffect(() => {
    if (pages <= 1) return;
    const id = setInterval(() => setTick((t) => t + 1), ms);
    return () => clearInterval(id);
  }, [pages, ms]);
  const page = tick % pages;
  return { rows: rows.slice(page * size, page * size + size), page, pages };
}

function Dots({ page, pages }: { page: number; pages: number }) {
  if (pages <= 1) return null;
  return (
    <span className="ml-2 inline-flex items-center gap-1" aria-label={`Page ${page + 1} of ${pages}`}>
      {Array.from({ length: pages }, (_, i) => (
        <span key={i} className={`h-1 rounded-full ${i === page ? "w-3.5 bg-slate-300" : "w-1 bg-slate-600"}`} />
      ))}
    </span>
  );
}

function Meter({ row }: { row: Row }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2 text-[0.95rem] font-semibold leading-tight">
        <span className="truncate">{row.name}</span>
        <span className="shrink-0 tabular-nums">
          <b className="text-base">{row.out}</b>
          <span className="text-slate-400"> / {row.total}</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-800">
        <i className="block h-full rounded bg-[#338ced]" style={{ width: `${row.total > 0 ? Math.min(100, (row.out / row.total) * 100) : 0}%` }} />
      </div>
    </div>
  );
}

function ColumnTitle({ children }: { children: ReactNode }) {
  return <div className="mb-2 flex items-center text-[0.72rem] font-extrabold uppercase tracking-widest text-slate-500">{children}</div>;
}

/** A short list that pages through on its own when it has more than ROWS entries. */
function ResourceColumn({ title, rows, empty }: { title: string; rows: Row[]; empty: string }) {
  const { rows: shown, page, pages } = useRotating(rows, ROWS, ROW_PAGE_MS);
  return (
    <div className="min-w-0">
      <ColumnTitle>
        {title}
        <Dots page={page} pages={pages} />
      </ColumnTitle>
      {rows.length === 0 && <div className="text-sm italic text-slate-500">{empty}</div>}
      <div className="flex flex-col gap-2.5">
        {shown.map((r, i) => (
          <Meter key={`${r.name}-${i}`} row={r} />
        ))}
      </div>
    </div>
  );
}

/** The vehicles admins chose to show on the wall, all at once and never paged, in as many columns as the panel width allows. */
function VehicleGrid({ rows }: { rows: Row[] }) {
  return (
    <div className="min-w-0">
      <ColumnTitle>Vehicles</ColumnTitle>
      {rows.length === 0 ? (
        <div className="text-sm italic text-slate-500">No vehicles set to show on the wall.</div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-4 gap-y-2.5">
          {rows.map((r, i) => (
            <Meter key={`${r.name}-${i}`} row={r} />
          ))}
        </div>
      )}
    </div>
  );
}

const LEVEL_STATUS: Record<string, SeverityLevel> = { Critical: "Critical", Alert: "High", Alarm: "Moderate", Normal: "Normal" };
const FLOOD_LEVEL: Record<string, SeverityLevel> = { Critical: "Critical", High: "High", Moderate: "Moderate", Low: "Normal" };

function WaterLevels({ data }: { data: DashboardData }) {
  const { rows, page, pages } = useRotating(data.waterLevels, 4, ROW_PAGE_MS);
  if (data.waterLevels.length === 0) return <div className="px-5 pb-4 text-sm italic text-slate-500">No water level readings yet.</div>;
  return (
    <div className="px-5 pb-3">
      <Dots page={page} pages={pages} />
      {rows.map((w) => {
        const status = w.level_meters >= 13 ? "Critical" : w.level_meters >= 12 ? "Alert" : w.level_meters >= 11 ? "Alarm" : "Normal";
        return (
          <div key={w.id} className="mt-2 flex items-center justify-between gap-3 border-b border-slate-400/10 pb-2">
            <div className="min-w-0">
              <div className="truncate font-bold">{w.waterway_name}</div>
              {w.updated_at ? <div className="text-xs text-slate-400">as of {fmt(w.updated_at, "MMM D, h:mm A")}</div> : null}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <SeverityIcon level={LEVEL_STATUS[status]} size={15} />
                {status}
              </span>
              <span className="w-16 text-right text-xl font-black tabular-nums">{w.level_meters.toFixed(1)} m</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function FloodedAreas({ data }: { data: DashboardData }) {
  const { rows, page, pages } = useRotating(data.floodedAreas, 3, ROW_PAGE_MS);
  if (data.floodedAreas.length === 0) return <div className="px-5 pb-4 text-sm italic text-slate-500">No flooded areas reported.</div>;
  return (
    <div className="px-5 pb-3">
      <Dots page={page} pages={pages} />
      {rows.map((f) => {
        const level = FLOOD_LEVEL[f.severity] ?? "Normal";
        return (
          <div key={f.id} className="mt-2 border-b border-slate-400/10 pb-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-bold">{f.barangay}</span>
              <span className="flex shrink-0 items-center gap-1.5 text-sm font-bold">
                <SeverityIcon level={level} size={15} />
                {f.severity}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-slate-400">
              <MapPin size={13} className="shrink-0" aria-hidden />
              <span className="truncate">{f.area_description}</span>
              {f.updates?.[0] && <span className="shrink-0">· {f.updates[0].status}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Slide({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <div className={`[grid-area:1/1] min-w-0 ${active ? "" : "invisible"}`} aria-hidden={!active}>
      {children}
    </div>
  );
}

export function ResourcesPanel({ data }: { data: DashboardData }) {
  const personnel: Row[] = data.personnel.map((p) => ({ name: p.agency, out: p.deployed, total: p.deployed + p.available }));
  const vehicles: Row[] = data.vehicles.filter((v) => v.show_on_wall).map((v) => ({ name: v.name, out: v.active, total: v.total }));
  const equipment: Row[] = data.equipment.map((e) => ({ name: e.name, out: e.deployed, total: e.quantity }));

  const slides = data.isWaterEvent ? (["resources", "water", "floods"] as const) : (["resources"] as const);
  const [slideTick, setSlideTick] = useState(0);
  useEffect(() => {
    if (slides.length <= 1) return;
    const id = setInterval(() => setSlideTick((t) => t + 1), SLIDE_MS);
    return () => clearInterval(id);
  }, [slides.length]);
  const slide = slides[slideTick % slides.length];

  const titles = {
    resources: { icon: Users, label: "Resources out", hint: "deployed / total" },
    water: { icon: Waves, label: "Water levels", hint: "metres" },
    floods: { icon: Droplets, label: "Flooded areas", hint: `${data.floodedAreas.length} reported` },
  } as const;
  const { icon: Icon, label, hint } = titles[slide];

  return (
    <section className="wall-panel flex flex-col overflow-hidden">
      <header className="flex items-center justify-between px-5 pt-3.5 pb-1">
        <h2 className="wall-h flex items-center gap-2.5">
          <Icon size="1.15em" className="text-slate-400" aria-hidden />
          {label}
        </h2>
        <div className="flex items-center gap-3 text-sm font-semibold text-slate-400">
          {slides.length > 1 &&
            slides.map((s, i) => (
              <button
                key={s}
                type="button"
                onClick={() => setSlideTick(i)}
                aria-label={titles[s].label}
                className={`h-2 rounded-full transition-all ${s === slide ? "w-5 bg-slate-200" : "w-2 bg-slate-600"}`}
              />
            ))}
          <span>{hint}</span>
        </div>
      </header>
      {/* All slides share one grid cell, so the panel keeps the tallest one's height
          and the Live incidents list above doesn't re-page every time the slide changes. */}
      <div className="grid">
        <Slide active={slide === "resources"}>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2.6fr)] gap-6 px-5 pb-4">
            <div className="flex min-w-0 flex-col gap-4">
              <ResourceColumn title="Personnel" rows={personnel} empty="No personnel logged for this event." />
              {equipment.length > 0 && <ResourceColumn title="Rescue equipment" rows={equipment} empty="" />}
            </div>
            <VehicleGrid rows={vehicles} />
          </div>
        </Slide>
        {data.isWaterEvent && (
          <>
            <Slide active={slide === "water"}>
              <WaterLevels data={data} />
            </Slide>
            <Slide active={slide === "floods"}>
              <FloodedAreas data={data} />
            </Slide>
          </>
        )}
      </div>
    </section>
  );
}
