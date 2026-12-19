export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getActiveSessions, getVehicles, getWaterRescueEquipment } from "../../actions";
import { ResourceForm } from "../resource-form";
import { PersonnelForm } from "../personnel-form";

export default async function ResourcesPage() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/admin");
  const [sessions, vehicles, equipment] = await Promise.all([getActiveSessions(), getVehicles(), getWaterRescueEquipment()]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-[1.35rem] font-extrabold">Resources</h1>
        <p className="text-sm text-slate-400">Vehicles, rescue equipment and personnel. The wall dashboard shows these under Resources out; only vehicles switched on under Wall are listed there.</p>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <ResourceForm initialVehicles={vehicles} initialEquipment={equipment} />
        <PersonnelForm activeSessions={sessions} />
      </div>
    </div>
  );
}
