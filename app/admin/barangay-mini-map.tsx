"use client";

import { useMemo } from "react";
import { BARANGAY_SHAPES } from "@/lib/barangay-geo";

const W = 880;

/** Small preview: San Juan's barangays, the chosen one highlighted, and the pin if there is one. */
export function BarangayMiniMap({
  barangay,
  lat,
  lng,
  height = 170,
  pinColor = "#f1f5f9",
}: {
  barangay: string;
  lat: number | null;
  lng: number | null;
  height?: number;
  pinColor?: string;
}) {
  const view = useMemo(() => {
    const focus = BARANGAY_SHAPES.find((s) => s.name === barangay);
    const pts = (focus ? [focus] : BARANGAY_SHAPES).flatMap((s) => s.rings[0]);
    let minX = Math.min(...pts.map((p) => p[0]));
    let maxX = Math.max(...pts.map((p) => p[0]));
    let minY = Math.min(...pts.map((p) => p[1]));
    let maxY = Math.max(...pts.map((p) => p[1]));
    if (lat != null && lng != null) {
      minX = Math.min(minX, lng);
      maxX = Math.max(maxX, lng);
      minY = Math.min(minY, lat);
      maxY = Math.max(maxY, lat);
    }
    // Zoom out around a single barangay so its neighbours show.
    const padX = (maxX - minX) * (focus ? 0.6 : 0.04);
    const padY = (maxY - minY) * (focus ? 0.35 : 0.04);
    minX -= padX;
    maxX += padX;
    minY -= padY;
    maxY += padY;
    const kx = Math.cos((((minY + maxY) / 2) * Math.PI) / 180);
    const s = Math.min(W / ((maxX - minX) * kx), height / (maxY - minY));
    const ox = (W - (maxX - minX) * kx * s) / 2;
    const oy = (height - (maxY - minY) * s) / 2;
    const project = (x: number, y: number): [number, number] => [ox + (x - minX) * kx * s, oy + (maxY - y) * s];
    return { project, focus };
  }, [barangay, lat, lng, height]);

  const { project, focus } = view;
  const path = (rings: [number, number][][]) =>
    rings.map((r) => r.map(([x, y], i) => `${i ? "L" : "M"}${project(x, y).map((v) => v.toFixed(1)).join(",")}`).join("") + "Z").join("");

  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full" role="img" aria-label={barangay ? `Map of ${barangay}` : "Map of San Juan"}>
      <rect width={W} height={height} fill="#0b1220" />
      {BARANGAY_SHAPES.map((s) => (
        <path
          key={s.mapName}
          d={path(s.rings)}
          fill={s === focus ? "#1757ac" : "#16233d"}
          stroke={s === focus ? "#9dc8f7" : "#0b1220"}
          strokeWidth={s === focus ? 2.5 : 1.5}
          fillRule="evenodd"
        />
      ))}
      {focus && BARANGAY_SHAPES.map((s) => {
        const [x, y] = project(...s.label);
        if (x < 0 || x > W || y < 8 || y > height - 4) return null;
        return (
          <text
            key={`l-${s.mapName}`}
            x={x}
            y={y}
            textAnchor="middle"
            fontSize={s === focus ? 14 : 11}
            fontWeight={s === focus ? 800 : 600}
            fill="#e2e8f0"
            fillOpacity={s === focus ? 1 : 0.7}
            stroke="#0b1220"
            strokeWidth={3}
            paintOrder="stroke"
          >
            {s.mapName}
          </text>
        );
      })}
      {lat != null && lng != null && (() => {
        const [x, y] = project(lng, lat);
        return (
          <g>
            <circle cx={x} cy={y} r={16} fill="none" stroke={pinColor} strokeOpacity={0.5} strokeWidth={2} />
            <circle cx={x} cy={y} r={8} fill={pinColor} stroke="#0b1220" strokeWidth={2.5} />
          </g>
        );
      })()}
    </svg>
  );
}
