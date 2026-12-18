export const dynamic = "force-dynamic";

import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { getActiveSessions, getIncidentBoard } from "../actions";
import { AdminShell } from "./admin-shell";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const [sessions, board] = await Promise.all([getActiveSessions(), getIncidentBoard()]);

  return (
    <AdminShell
      user={{ display_name: user.display_name, username: user.username, role: user.role }}
      events={sessions.map((s) => ({ id: s.id, name: s.name }))}
      openCount={board.active.length}
    >
      {children}
    </AdminShell>
  );
}
