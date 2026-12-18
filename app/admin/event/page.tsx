export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getActiveSessions } from "../../actions";
import { SessionManager } from "../session-manager";
import { PreparednessForm } from "../preparedness-form";
import { FloodForm } from "../flood-form";

export default async function EventSetupPage() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/admin");
  const sessions = await getActiveSessions();

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-[1.35rem] font-extrabold">Event setup</h1>
        <p className="text-sm text-slate-400">
          Start, rename and close events. Directives appear on the wall dashboard&apos;s Directives bar; floods and water levels show for typhoon, flood and rain events.
        </p>
      </div>
      <SessionManager activeSessions={sessions} />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <PreparednessForm activeSessions={sessions} />
        <FloodForm activeSessions={sessions} />
      </div>
    </div>
  );
}
