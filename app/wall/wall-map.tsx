"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { fmt } from "@/lib/time";
import type { Incident } from "../actions";
import { incidentLatLng } from "@/lib/incident-position";
import {
  NEW_WINDOW_MS,
  SEVERITY_COLOR,
  barangayFromMapName,
  escapeHtml,
  formatDuration,
  isOpen,
  mapNameFromBarangay,
  severityLevel,
  severityRank,
} from "@/lib/incidents";
import sanjuanGeoRaw from "../../public/map/sanjuan.json";
import sanjuanStreetsRaw from "../../public/map/sanjuan-streets.json";
import sanJuanRiverRaw from "../../public/map/san-juan-river.json";
import ermitanoCreekRaw from "../../public/map/ermitano-creek.json";
import maytunasCreekRaw from "../../public/map/maytunas-creek.json";
import { BARANGAY_RAMP } from "./wall-ramp";

const MAP_EDGE = "#0b1220";

type GeoFeature = { type: string; properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } };
const sanjuanGeo = sanjuanGeoRaw as unknown as { features: GeoFeature[] };

const polygons = {
  type: "FeatureCollection",
  features: sanjuanGeo.features.filter((f) => f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon"),
};

function labelName(f: GeoFeature): string | undefined {
  const rel = (f.properties["@relations"] as { reltags?: { name?: string } }[] | undefined)?.[0];
  return (f.properties.name as string | undefined) ?? rel?.reltags?.name;
}
const labelPoints = sanjuanGeo.features
  .filter((f) => f.geometry.type === "Point")
  .map((f) => ({ name: labelName(f), lnglat: f.geometry.coordinates as [number, number] }))
  .filter((p): p is { name: string; lnglat: [number, number] } => !!p.name);

const majorStreets = {
  type: "FeatureCollection",
  features: (sanjuanStreetsRaw as unknown as { features: GeoFeature[] }).features.filter((f) =>
    ["motorway", "trunk", "primary", "secondary"].includes(String(f.properties.highway))
  ),
};

const waterways = {
  type: "FeatureCollection",
  features: [sanJuanRiverRaw, ermitanoCreekRaw, maytunasCreekRaw].map((geometry) => ({ type: "Feature", properties: {}, geometry })),
};

function pinHtml(color: string, isNew: boolean) {
  return `<div class="wall-pin" style="--c:${color}">${
    isNew ? '<span class="wall-pin-pulse"></span><span class="wall-pin-ring"></span>' : ""
  }<span class="wall-pin-dot"></span></div>`;
}

function popupHtml(inc: Incident) {
  const level = severityLevel(inc.severity);
  return `<div class="wall-popup-body">
    <div class="wall-popup-time">${escapeHtml(fmt(inc.created_at, "MMM D, h:mm A"))} · ${escapeHtml(inc.status)}</div>
    <div class="wall-popup-title">${escapeHtml(inc.name)}</div>
    <div class="wall-popup-meta"><b style="color:${SEVERITY_COLOR[level]}">${level}</b> · ${escapeHtml(inc.type)}</div>
    <div class="wall-popup-meta">${escapeHtml(inc.barangay)}${inc.location ? " · " + escapeHtml(inc.location) : ""}</div>
    <div class="wall-popup-meta">Unit: ${escapeHtml(inc.responding_unit || "None")}</div>
  </div>`;
}

export default function WallMap({ incidents, now }: { incidents: Incident[]; now: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const areasRef = useRef<L.GeoJSON | null>(null);
  const pinsRef = useRef<L.LayerGroup | null>(null);

  // Build the map once.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      zoomSnap: 0.1,
    });
    mapRef.current = map;

    areasRef.current = L.geoJSON(polygons as never, {
      style: () => ({ color: MAP_EDGE, weight: 1.5, fillColor: BARANGAY_RAMP[0], fillOpacity: 0.95 }),
    }).addTo(map);
    L.geoJSON(majorStreets as never, {
      style: (f) => ({
        color: "#94a3b8",
        opacity: 0.28,
        weight: f?.properties?.highway === "secondary" ? 1.2 : 2,
      }),
      interactive: false,
    }).addTo(map);
    L.geoJSON(waterways as never, {
      style: { color: "#7dd3fc", opacity: 0.35, weight: 3, lineCap: "round" },
      interactive: false,
    }).addTo(map);
    for (const p of labelPoints) {
      L.tooltip({ permanent: true, direction: "center", className: "wall-label", interactive: false })
        .setLatLng([p.lnglat[1], p.lnglat[0]])
        .setContent(escapeHtml(p.name))
        .addTo(map);
    }
    pinsRef.current = L.layerGroup().addTo(map);

    const fit = () => {
      map.invalidateSize();
      const h = el.clientHeight;
      const bounds = areasRef.current?.getBounds();
      if (bounds?.isValid() && h > 0) {
        map.fitBounds(bounds, {
          paddingTopLeft: [24, Math.round(h * 0.09)],
          paddingBottomRight: [24, Math.round(h * 0.17)],
          animate: false,
        });
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      areasRef.current = null;
      pinsRef.current = null;
    };
  }, []);

  // Shade barangays by how many incidents this event has had there.
  useEffect(() => {
    const counts: Record<string, number> = {};
    for (const inc of incidents) {
      const key = mapNameFromBarangay(inc.barangay);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    areasRef.current?.eachLayer((layer) => {
      const feature = (layer as L.Path & { feature?: GeoFeature }).feature;
      const name = feature ? String(feature.properties.name ?? "") : "";
      const n = counts[name] ?? 0;
      (layer as L.Path).setStyle({ fillColor: BARANGAY_RAMP[Math.min(n, 4)] });
      (layer as L.Path).unbindTooltip();
      (layer as L.Path).bindTooltip(
        `${escapeHtml(barangayFromMapName(name))}: ${n} incident${n === 1 ? "" : "s"}`,
        { sticky: true, className: "wall-hover" }
      );
    });
  }, [incidents]);

  // Pins for open incidents; most severe drawn last (on top).
  useEffect(() => {
    const group = pinsRef.current;
    if (!group || !now) return;
    group.clearLayers();
    const open = incidents.filter(isOpen).sort((a, b) => severityRank(a.severity) - severityRank(b.severity));
    for (const inc of open) {
      const ll = incidentLatLng(inc);
      if (!ll) continue;
      const level = severityLevel(inc.severity);
      const isNew = now - inc.created_at < NEW_WINDOW_MS;
      const marker = L.marker(ll, {
        icon: L.divIcon({ html: pinHtml(SEVERITY_COLOR[level], isNew), className: "", iconSize: [22, 22], iconAnchor: [11, 11] }),
        riseOnHover: true,
        zIndexOffset: severityRank(inc.severity) * 100,
      }).bindPopup(popupHtml(inc), { className: "wall-popup", maxWidth: 300 });
      if (level === "Critical") {
        marker.bindTooltip(escapeHtml(`${inc.type} · ${formatDuration(now - inc.created_at)}`), {
          permanent: true,
          direction: "right",
          offset: [16, 0],
          className: "wall-callout",
        });
      }
      marker.addTo(group);
    }
  }, [incidents, now]);

  return <div ref={containerRef} className="wall-map absolute inset-0" />;
}
