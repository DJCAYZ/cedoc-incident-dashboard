import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { SEVERITY_COLOR, severityLevel, type SeverityLevel } from "@/lib/incidents";

const ICONS: Record<SeverityLevel, typeof CircleAlert> = {
  Critical: CircleAlert,
  High: TriangleAlert,
  Moderate: TriangleAlert,
  Normal: CircleCheck,
};

/** Severity as icon + label. The colour sits on the icon; the text stays in the text colour. */
export function SeverityLabel({
  severity,
  iconSize = 16,
  className = "",
}: {
  severity: string;
  iconSize?: number;
  className?: string;
}) {
  const level = severityLevel(severity);
  const Icon = ICONS[level];
  return (
    <span className={`inline-flex items-center gap-1.5 font-bold whitespace-nowrap ${className}`}>
      <Icon size={iconSize} strokeWidth={2.4} color={SEVERITY_COLOR[level]} className="shrink-0" aria-hidden />
      {level}
    </span>
  );
}

export function SeverityIcon({ level, size = 16 }: { level: SeverityLevel; size?: number }) {
  const Icon = ICONS[level];
  return <Icon size={size} strokeWidth={2.4} color={SEVERITY_COLOR[level]} className="shrink-0" aria-hidden />;
}

/** Pill badge used by the KPI page (moved from the old dashboard view, same look). */
export function SeverityBadge({ severity }: { severity: string }) {
  const level = severityLevel(severity);
  const styles: Record<SeverityLevel, string> = {
    Critical: "bg-red-500/10 text-red-400 border-red-500/30",
    High: "bg-orange-500/10 text-orange-400 border-orange-500/30",
    Moderate: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
    Normal: "bg-green-500/10 text-green-400 border-green-500/30",
  };
  const Icon = ICONS[level];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-semibold border ${styles[level]}`}>
      <Icon size={14} className="shrink-0" aria-hidden />
      {level}
    </span>
  );
}
