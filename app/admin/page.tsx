export const dynamic = "force-dynamic";

import { requireUser } from "@/lib/auth";
import { getActiveSessions, getIncidentBoard, getIncidentById } from "../actions";
import { LogIncidentForm } from "./log-incident-form";
import { IncidentBoard } from "./incident-board";

export default async function LogIncidentPage({ searchParams }: { searchParams: Promise<{ edit?: string; from?: string }> }) {
  await requireUser();
  const { edit, from } = await searchParams;
  const editId = Number(edit);
  const [sessions, board, editIncident] = await Promise.all([
    getActiveSessions(),
    getIncidentBoard(),
    Number.isInteger(editId) && editId > 0 ? getIncidentById(editId) : Promise.resolve(undefined),
  ]);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
      <LogIncidentForm
        key={editIncident?.id ?? "new"}
        sessions={sessions}
        editIncident={editIncident ?? null}
        returnTo={from === "incidents" ? "/admin/incidents" : "/admin"}
      />
      <div className="sticky top-[5.25rem] hidden lg:block">
        <IncidentBoard initial={board} variant="side" />
      </div>
    </div>
  );
}
