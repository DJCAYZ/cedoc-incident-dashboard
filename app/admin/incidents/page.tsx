export const dynamic = "force-dynamic";

import { requireUser } from "@/lib/auth";
import { getIncidentBoard } from "../../actions";
import { IncidentBoard } from "../incident-board";

export default async function IncidentsPage() {
  await requireUser();
  const board = await getIncidentBoard();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-[1.35rem] font-extrabold">Incidents</h1>
        <p className="text-sm text-slate-400">Open incidents from every event, and resolved ones from the active events. Updates every 15 seconds.</p>
      </div>
      <IncidentBoard initial={board} variant="page" />
    </div>
  );
}
