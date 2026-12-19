import { Siren } from "lucide-react";
import { ALERT_LEVEL_INFO, alertLevel } from "@/lib/alert-levels";

/** The event's emergency alert level, in the colors of the CDRRMO Emergency Alert Level chart. */
export function AlertBadge({ level }: { level: string | null | undefined }) {
  const info = ALERT_LEVEL_INFO[alertLevel(level)];
  return (
    <div
      role="status"
      title={`${info.color} Alert · ${info.name}: ${info.threat}`}
      className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-4 py-2 shadow-[0_0_0_1px_rgba(255,255,255,.08)]"
      style={{ background: info.bg, color: info.fg }}
    >
      <Siren size={20} strokeWidth={2.4} aria-hidden />
      <span className="text-lg font-black uppercase tracking-[0.08em]">{info.color} alert</span>
      <span className="text-[0.95rem] font-bold opacity-85">· {info.name}</span>
    </div>
  );
}
