/**
 * The AI Word report calls Ollama running on the CEDOC PC, which Vercel's
 * servers can't reach. Off on Vercel, on everywhere else (npm run dev, Docker).
 * Set AI_REPORTS_ENABLED=true or false to override.
 */
export function aiReportsEnabled(): boolean {
  const flag = process.env.AI_REPORTS_ENABLED;
  if (flag) return flag === "true";
  return !process.env.VERCEL;
}
