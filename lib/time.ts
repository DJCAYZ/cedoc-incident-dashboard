// All times are shown in Manila time, on the server and in every browser, so
// server-rendered and client-rendered text always match (Vercel servers run in UTC).
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

export const TIME_ZONE = "Asia/Manila";

/** Format a timestamp (ms) in Manila time with a dayjs pattern, e.g. "MMM D, h:mm A". */
export function fmt(ms: number, pattern: string): string {
  return dayjs(ms).tz(TIME_ZONE).format(pattern);
}

/** Value for <input type="datetime-local">, in Manila time. */
export function toManilaInput(ms: number): string {
  return fmt(ms, "YYYY-MM-DDTHH:mm");
}

/** Parse a datetime-local value as Manila time. NaN if empty or invalid. */
export function fromManilaInput(value: string): number {
  if (!value) return NaN;
  const d = dayjs.tz(value, TIME_ZONE);
  return d.isValid() ? d.valueOf() : NaN;
}
