/** San Juan CDRRMO Emergency Alert Levels, lowest to highest. Stored per event in sessions.alert_level. */
export const ALERT_LEVELS = ["white", "yellow", "blue", "red"] as const;
export type AlertLevel = (typeof ALERT_LEVELS)[number];

export const ALERT_LEVEL_INFO: Record<AlertLevel, { color: string; name: string; threat: string; bg: string; fg: string }> = {
  white: { color: "White", name: "Monitoring", threat: "No immediate threat", bg: "#f1f5f9", fg: "#0f172a" },
  yellow: { color: "Yellow", name: "Alert", threat: "Could cause significant inconvenience", bg: "#facc15", fg: "#1c1917" },
  blue: { color: "Blue", name: "High alert", threat: "Significant threat", bg: "#2563eb", fg: "#ffffff" },
  red: { color: "Red", name: "Full alert", threat: "Causes a serious threat", bg: "#dc2626", fg: "#ffffff" },
};

export function isAlertLevel(value: unknown): value is AlertLevel {
  return typeof value === "string" && (ALERT_LEVELS as readonly string[]).includes(value);
}

/** The stored value as a known level; anything unexpected reads as White (monitoring). */
export function alertLevel(value: string | null | undefined): AlertLevel {
  return isAlertLevel(value) ? value : "white";
}
