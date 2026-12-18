// Shared incident vocabulary and helpers, used by server actions and client UI.
// The stored strings (types, severities with emoji, statuses) must stay exactly
// as they are: existing records, the KPI page and the reports depend on them.

export const INCIDENT_TYPES = [
  "Medical Case", "Trauma", "Heat Exhaustion", "Slips and Falls",
  "Road Traffic Accidents", "Missing Persons", "Lost Children",
  "Fire Incidents", "Public Disturbance", "Electrical Hazards",
  "Water-related Injuries", "Clearing Operation", "Other",
] as const;

export const SEVERITIES = ["🔴 Critical", "🟠 High", "🟡 Moderate", "🟢 Normal"] as const;
export type SeverityLevel = "Critical" | "High" | "Moderate" | "Normal";
export const SEVERITY_LEVELS: SeverityLevel[] = ["Critical", "High", "Moderate", "Normal"];

/** Open statuses, in the order an incident moves through them. "Closed" means resolved. */
export const OPEN_STATUSES = ["Reported", "Validated", "Response Ongoing", "Monitoring"] as const;
export const CLOSED_STATUS = "Closed";

export const RESPONDING_UNITS = ["None", "BFP", "PNP", "EMS", "CDRRMD", "TPMO", "POSO", "PID", "CHO", "CENRO", "GSD", "CSWDD", "CHD"] as const;

/** Several units can respond; they are stored as one string, e.g. "BFP, PNP". */
export function parseUnits(value: string | null | undefined): string[] {
  const units = (value ?? "").split(",").map((u) => u.trim()).filter(Boolean);
  return units.length ? units : ["None"];
}

/** Tap a unit chip: "None" clears the others, any other unit clears "None". */
export function toggleUnit(units: string[], unit: string): string[] {
  if (unit === "None") return ["None"];
  const next = units.includes(unit) ? units.filter((u) => u !== unit) : [...units.filter((u) => u !== "None"), unit];
  return next.length ? next : ["None"];
}

export const BARANGAYS: { name: string; district: 1 | 2 }[] = [
  { name: "Balong-Bato", district: 1 },
  { name: "Batis", district: 1 },
  { name: "Corazon de Jesus", district: 1 },
  { name: "Ermitaño", district: 1 },
  { name: "Isabelita", district: 1 },
  { name: "Kabayanan", district: 1 },
  { name: "Pasadena", district: 1 },
  { name: "Pedro Cruz", district: 1 },
  { name: "Rivera", district: 1 },
  { name: "Salapan", district: 1 },
  { name: "San Perfecto", district: 1 },
  { name: "Addition Hills", district: 2 },
  { name: "Greenhills", district: 2 },
  { name: "Little Baguio", district: 2 },
  { name: "Maytunas", district: 2 },
  { name: "Onse", district: 2 },
  { name: "Progreso", district: 2 },
  { name: "St. Joseph (Halo-halo)", district: 2 },
  { name: "Santa Lucia", district: 2 },
  { name: "Tibagan", district: 2 },
  { name: "West Crame", district: 2 },
];

/** The map files name one barangay differently from incident records. */
const MAP_NAME_TO_BARANGAY: Record<string, string> = { "Saint Joseph": "St. Joseph (Halo-halo)" };
const BARANGAY_TO_MAP_NAME: Record<string, string> = { "St. Joseph (Halo-halo)": "Saint Joseph" };

/** Name used in public/map/*.json -> name used in incident records. */
export function barangayFromMapName(mapName: string): string {
  return MAP_NAME_TO_BARANGAY[mapName] ?? mapName;
}

/** Name used in incident records -> name used in public/map/*.json. */
export function mapNameFromBarangay(barangay: string): string {
  return BARANGAY_TO_MAP_NAME[barangay] ?? barangay;
}

/** "🔴 Critical" -> "Critical". Unknown values count as Normal. */
export function severityLevel(severity: string): SeverityLevel {
  if (severity.includes("Critical")) return "Critical";
  if (severity.includes("High")) return "High";
  if (severity.includes("Moderate")) return "Moderate";
  return "Normal";
}

export function severityRank(severity: string): number {
  return { Critical: 4, High: 3, Moderate: 2, Normal: 1 }[severityLevel(severity)];
}

/** Fixed status palette (validated for the dark surfaces). Always shown with an icon and a label. */
export const SEVERITY_COLOR: Record<SeverityLevel, string> = {
  Critical: "#dc3c3d",
  High: "#f18a59",
  Moderate: "#fbb315",
  Normal: "#0aac23",
};

export function isOpen(incident: { status: string }) {
  return incident.status !== CLOSED_STATUS;
}

/** Incidents logged within this window count as "new". */
export const NEW_WINDOW_MS = 60 * 60 * 1000;
/** Open incidents older than this are flagged. */
export const OVERDUE_MS = 60 * 60 * 1000;

/** 4 min, 1 h 08 m, 2 d 3 h */
export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h < 24) return `${h} h ${String(m).padStart(2, "0")} m`;
  const d = Math.floor(h / 24);
  return `${d} d ${h % 24} h`;
}

export function isWaterRelatedEvent(sessionName: string): boolean {
  const lower = sessionName.toLowerCase();
  return ["typhoon", "rain", "flood", "bagyo", "habagat", "storm"].some((w) => lower.includes(w));
}

/** The incident's location is stored as "Street, landmark" or just one of them. */
export function splitLocation(location: string, streetNames: string[] = []): { street: string; landmark: string } {
  const value = location.trim();
  if (value.includes(",")) {
    const [street, ...rest] = value.split(",");
    return { street: street.trim(), landmark: rest.join(",").trim() };
  }
  if (streetNames.some((s) => s.toLowerCase() === value.toLowerCase())) return { street: value, landmark: "" };
  return { street: "", landmark: value };
}

export function joinLocation(street: string, landmark: string): string {
  const s = street.trim();
  const l = landmark.trim();
  return s && l ? `${s}, ${l}` : s || l;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
