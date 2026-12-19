"use server";

import {
  incidentsTable,
  sessionsTable,
  vehiclesTable,
  waterRescueEquipmentTable,
  personnelTable,
  preparednessTable,
  floodedAreasTable,
  waterLevelsTable,
  floodedAreaUpdatesTable,
  waterLevelUpdatesTable,
} from "@/db/schema";
import { eq, desc, ne, and, gte, inArray } from "drizzle-orm";
import { revalidatePath, unstable_cache } from "next/cache";
import dayjs from "dayjs";

import { db } from "@/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { DATA_TAG, expireTag } from "@/lib/cache-tags";
import { CLOSED_STATUS, OPEN_STATUSES, isWaterRelatedEvent } from "@/lib/incidents";
import { TIME_ZONE } from "@/lib/time";
import { isAlertLevel, type AlertLevel } from "@/lib/alert-levels";

export type InsertIncident = typeof incidentsTable.$inferInsert;
export type Incident = typeof incidentsTable.$inferSelect;
export type Session = typeof sessionsTable.$inferSelect;
export type Vehicle = typeof vehiclesTable.$inferSelect;
export type WaterRescueEquipment = typeof waterRescueEquipmentTable.$inferSelect;
export type Personnel = typeof personnelTable.$inferSelect;
export type Preparedness = typeof preparednessTable.$inferSelect;
export type FloodedArea = typeof floodedAreasTable.$inferSelect & {
  updates?: FloodedAreaUpdate[];
};
export type WaterLevel = typeof waterLevelsTable.$inferSelect;
export type FloodedAreaUpdate = typeof floodedAreaUpdatesTable.$inferSelect;
export type WaterLevelUpdate = typeof waterLevelUpdatesTable.$inferSelect;

function revalidateAll() {
  expireTag(DATA_TAG);
  revalidatePath("/");
  revalidatePath("/admin", "layout");
}

// --- Session Logic ---

export async function getActiveSessions() {
  await requireUser();
  return await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.status, "active"))
    .orderBy(desc(sessionsTable.started_at));
}

export async function getSessionById(
  id: number
): Promise<Session | undefined> {
  await requireUser();
  const sessions = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, id))
    .limit(1);
  return sessions.length > 0 ? sessions[0] : undefined;
}

export async function createEventSession(name: string) {
  await requireAdmin();
  const newSession = await db
    .insert(sessionsTable)
    .values({
      name: name,
      type: "event",
      status: "active",
      started_at: Date.now(),
    })
    .returning();
  revalidateAll();
  return newSession[0];
}

export async function closeSession(id: number) {
  await requireAdmin();
  await db
    .update(sessionsTable)
    .set({ status: "closed", closed_at: Date.now() })
    .where(eq(sessionsTable.id, id));
  revalidateAll();
}

export async function updateSessionName(id: number, name: string) {
  await requireAdmin();
  await db
    .update(sessionsTable)
    .set({ name })
    .where(eq(sessionsTable.id, id));
  revalidateAll();
}

export async function setSessionAlertLevel(id: number, level: AlertLevel) {
  await requireAdmin();
  if (!isAlertLevel(level)) throw new Error("Unknown alert level");
  await db
    .update(sessionsTable)
    .set({ alert_level: level })
    .where(eq(sessionsTable.id, id));
  revalidateAll();
}

export async function getAllSessions() {
  await requireUser();
  return await db
    .select()
    .from(sessionsTable)
    .orderBy(desc(sessionsTable.started_at));
}

// --- Incident Logic ---

export async function getIncidents(sessionId?: number) {
  await requireUser();
  if (sessionId) {
    return await db
      .select()
      .from(incidentsTable)
      .where(eq(incidentsTable.session_id, sessionId))
      .orderBy(desc(incidentsTable.created_at));
  }
  return await db
    .select()
    .from(incidentsTable)
    .orderBy(desc(incidentsTable.created_at));
}

export async function getActiveIncidents(sessionId?: number) {
  await requireUser();
  if (sessionId) {
    return await db
      .select()
      .from(incidentsTable)
      .where(
        and(
          ne(incidentsTable.status, "Closed"),
          eq(incidentsTable.session_id, sessionId)
        )
      )
      .orderBy(desc(incidentsTable.created_at));
  }
  return await db
    .select()
    .from(incidentsTable)
    .where(ne(incidentsTable.status, "Closed"))
    .orderBy(desc(incidentsTable.created_at));
}

export async function getResolvedIncidents(sessionId?: number) {
  await requireUser();
  if (sessionId) {
    return await db
      .select()
      .from(incidentsTable)
      .where(
        and(
          eq(incidentsTable.status, "Closed"),
          eq(incidentsTable.session_id, sessionId)
        )
      )
      .orderBy(desc(incidentsTable.created_at));
  }
  return await db
    .select()
    .from(incidentsTable)
    .where(eq(incidentsTable.status, "Closed"))
    .orderBy(desc(incidentsTable.created_at));
}

export async function createIncident(data: InsertIncident) {
  const user = await requireUser();
  // The id is assigned by the database and "logged by" is always the signed-in account.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, call_taker, ...rest } = data;
  await db.insert(incidentsTable).values({ ...rest, call_taker: user.display_name });
  revalidateAll();
}

export async function getIncidentById(id: number): Promise<Incident | undefined> {
  await requireUser();
  const rows = await db.select().from(incidentsTable).where(eq(incidentsTable.id, id)).limit(1);
  return rows[0];
}

/** Manila time for update stamps; the server itself may run in UTC. */
function manilaStamp(ms: number) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ms));
}

/**
 * A quick update from the incident board: change the status, add a note,
 * and/or resolve. Notes are appended to the incident's log with the time and
 * the signed-in person's name.
 */
export async function addIncidentUpdate(
  id: number,
  input: { status?: string; note?: string; resolve?: boolean }
) {
  const user = await requireUser();
  const [incident] = await db.select().from(incidentsTable).where(eq(incidentsTable.id, id)).limit(1);
  if (!incident) throw new Error("That incident no longer exists.");

  const now = Date.now();
  const changes: Partial<InsertIncident> = {};
  if (input.resolve) {
    changes.status = CLOSED_STATUS;
    changes.resolved_at = now;
  } else if (input.status && (OPEN_STATUSES as readonly string[]).includes(input.status) && input.status !== incident.status) {
    changes.status = input.status;
    changes.resolved_at = null;
  }

  const note = (input.note ?? "").trim().slice(0, 2000);
  if (note) {
    const line = `[${manilaStamp(now)} · ${user.display_name}] ${note}`;
    changes.details = incident.details ? `${incident.details}\n${line}` : line;
  }

  if (Object.keys(changes).length === 0) return;
  await db.update(incidentsTable).set(changes).where(eq(incidentsTable.id, id));
  revalidateAll();
}

export async function resolveIncident(id: number) {
  await requireUser();
  await db
    .update(incidentsTable)
    .set({
      status: "Closed",
      resolved_at: Date.now(),
    })
    .where(eq(incidentsTable.id, id));
  revalidateAll();
}

export async function updateIncident(id: number, input: Partial<InsertIncident>) {
  await requireUser();
  // Who logged it never changes on edit.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id: _id, call_taker, ...data } = input;
  if (data.status === "Closed") {
    data.resolved_at = Date.now();
  } else if (data.status && data.status !== "Closed") {
    data.resolved_at = null;
  }
  await db.update(incidentsTable).set(data).where(eq(incidentsTable.id, id));
  revalidateAll();
}

// --- Vehicle Logic (dynamic) ---

export async function getVehicles(): Promise<Vehicle[]> {
  await requireUser();
  return await db.select().from(vehiclesTable).orderBy(vehiclesTable.id);
}

export async function addVehicle(name: string, active: number, total: number) {
  await requireAdmin();
  await db.insert(vehiclesTable).values({ name, active, total });
  revalidateAll();
}

export async function updateVehicle(id: number, active: number, total: number, showOnWall: boolean) {
  await requireAdmin();
  await db
    .update(vehiclesTable)
    .set({ active, total, show_on_wall: showOnWall })
    .where(eq(vehiclesTable.id, id));
  revalidateAll();
}

export async function deleteVehicle(id: number) {
  await requireAdmin();
  await db.delete(vehiclesTable).where(eq(vehiclesTable.id, id));
  revalidateAll();
}

// --- Water Rescue Equipment Logic (dynamic) ---

export async function getWaterRescueEquipment(): Promise<WaterRescueEquipment[]> {
  await requireUser();
  return await db
    .select()
    .from(waterRescueEquipmentTable)
    .orderBy(waterRescueEquipmentTable.id);
}

export async function addWaterRescueEquipment(
  name: string,
  quantity: number,
  deployed: number
) {
  await requireAdmin();
  await db
    .insert(waterRescueEquipmentTable)
    .values({ name, quantity, deployed });
  revalidateAll();
}

export async function updateWaterRescueEquipment(
  id: number,
  quantity: number,
  deployed: number
) {
  await requireAdmin();
  await db
    .update(waterRescueEquipmentTable)
    .set({ quantity, deployed })
    .where(eq(waterRescueEquipmentTable.id, id));
  revalidateAll();
}

export async function deleteWaterRescueEquipment(id: number) {
  await requireAdmin();
  await db
    .delete(waterRescueEquipmentTable)
    .where(eq(waterRescueEquipmentTable.id, id));
  revalidateAll();
}

// --- Personnel Logic (per session, per agency) ---

export async function getPersonnel(sessionId: number): Promise<Personnel[]> {
  await requireUser();
  const records = await db
    .select()
    .from(personnelTable)
    .where(eq(personnelTable.session_id, sessionId))
    .orderBy(personnelTable.agency);
  return records.filter((r) => r.agency !== "MDRRMO");
}

export async function upsertPersonnel(
  sessionId: number,
  agency: string,
  deployed: number,
  available: number
) {
  await requireAdmin();
  const existing = await db
    .select()
    .from(personnelTable)
    .where(
      and(
        eq(personnelTable.session_id, sessionId),
        eq(personnelTable.agency, agency)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(personnelTable)
      .set({ deployed, available })
      .where(eq(personnelTable.id, existing[0].id));
  } else {
    await db
      .insert(personnelTable)
      .values({ session_id: sessionId, agency, deployed, available });
  }
  revalidateAll();
}

export async function deletePersonnel(id: number) {
  await requireAdmin();
  await db.delete(personnelTable).where(eq(personnelTable.id, id));
  revalidateAll();
}

// --- Preparedness Logic ---

export async function getPreparedness(sessionId: number): Promise<Preparedness[]> {
  await requireUser();
  return await db
    .select()
    .from(preparednessTable)
    .where(eq(preparednessTable.session_id, sessionId))
    .orderBy(desc(preparednessTable.created_at));
}

export async function createPreparedness(
  sessionId: number,
  title: string,
  description: string
) {
  await requireAdmin();
  await db.insert(preparednessTable).values({
    session_id: sessionId,
    title,
    description,
    created_at: Date.now(),
  });
  revalidateAll();
}

export async function deletePreparedness(id: number) {
  await requireAdmin();
  await db.delete(preparednessTable).where(eq(preparednessTable.id, id));
  revalidateAll();
}

// --- Flooded Areas Logic ---

export async function getFloodedAreas(sessionId: number): Promise<FloodedArea[]> {
  await requireUser();
  const areas = await db
    .select()
    .from(floodedAreasTable)
    .where(eq(floodedAreasTable.session_id, sessionId))
    .orderBy(desc(floodedAreasTable.created_at));

  if (areas.length === 0) return [];

  const areaIds = areas.map(a => a.id);
  const updates = await db
    .select()
    .from(floodedAreaUpdatesTable)
    .where(inArray(floodedAreaUpdatesTable.flooded_area_id, areaIds))
    .orderBy(desc(floodedAreaUpdatesTable.updated_at));

  return areas.map(area => ({
    ...area,
    updates: updates.filter(u => u.flooded_area_id === area.id)
  }));
}

export async function createFloodedArea(
  sessionId: number,
  barangay: string,
  areaDescription: string,
  severity: string,
  depthMeters: number = 0,
  floodTime: number | null = null
) {
  await requireAdmin();
  await db.insert(floodedAreasTable).values({
    session_id: sessionId,
    barangay,
    area_description: areaDescription,
    severity,
    depth_meters: depthMeters,
    flood_time: floodTime,
    created_at: Date.now(),
  });
  revalidateAll();
}

export async function deleteFloodedArea(id: number) {
  await requireAdmin();
  await db.delete(floodedAreasTable).where(eq(floodedAreasTable.id, id));
  revalidateAll();
}

export async function addFloodUpdate(floodedAreaId: number, status: string) {
  await requireAdmin();
  await db.insert(floodedAreaUpdatesTable).values({
    flooded_area_id: floodedAreaId,
    status,
    updated_at: Date.now(),
  });
  revalidateAll();
}

export async function getFloodUpdates(floodedAreaId: number): Promise<FloodedAreaUpdate[]> {
  await requireUser();
  return await db
    .select()
    .from(floodedAreaUpdatesTable)
    .where(eq(floodedAreaUpdatesTable.flooded_area_id, floodedAreaId))
    .orderBy(desc(floodedAreaUpdatesTable.updated_at));
}

// --- Water Levels Logic ---

export async function getWaterLevels(sessionId: number): Promise<WaterLevel[]> {
  await requireUser();
  return await db
    .select()
    .from(waterLevelsTable)
    .where(eq(waterLevelsTable.session_id, sessionId))
    .orderBy(waterLevelsTable.waterway_name);
}

export async function upsertWaterLevel(
  sessionId: number,
  waterwayName: string,
  levelMeters: number
) {
  await requireAdmin();
  let status = "Normal";
  if (levelMeters >= 13) status = "Critical";
  else if (levelMeters >= 12) status = "Alert";
  else if (levelMeters >= 11) status = "Alarm";

  const existing = await db
    .select()
    .from(waterLevelsTable)
    .where(
      and(
        eq(waterLevelsTable.session_id, sessionId),
        eq(waterLevelsTable.waterway_name, waterwayName)
      )
    )
    .limit(1);

  let waterLevelId;

  if (existing.length > 0) {
    waterLevelId = existing[0].id;
    await db
      .update(waterLevelsTable)
      .set({ level_meters: levelMeters, status, updated_at: Date.now() })
      .where(eq(waterLevelsTable.id, waterLevelId));
  } else {
    const inserted = await db.insert(waterLevelsTable).values({
      session_id: sessionId,
      waterway_name: waterwayName,
      level_meters: levelMeters,
      status,
      updated_at: Date.now(),
    }).returning();
    waterLevelId = inserted[0].id;
  }

  await db.insert(waterLevelUpdatesTable).values({
    water_level_id: waterLevelId,
    level_meters: levelMeters,
    status,
    updated_at: Date.now(),
  });

  revalidateAll();
}

// --- Cached reads for polling screens ---
// Kept in Next's data cache until something changes (revalidateAll expires
// DATA_TAG on every write), so wall screens don't keep the database awake.

const loadDashboard = unstable_cache(
  async (sessionId: number) => {
    const [session] = await db.select().from(sessionsTable).where(eq(sessionsTable.id, sessionId)).limit(1);
    if (!session) return null;
    const water = isWaterRelatedEvent(session.name);

    const [incidents, vehicles, equipment, personnel, preparedness, areas, waterLevels] = await Promise.all([
      db.select().from(incidentsTable).where(eq(incidentsTable.session_id, sessionId)).orderBy(desc(incidentsTable.created_at)),
      db.select().from(vehiclesTable).orderBy(vehiclesTable.id),
      db.select().from(waterRescueEquipmentTable).orderBy(waterRescueEquipmentTable.id),
      db.select().from(personnelTable).where(eq(personnelTable.session_id, sessionId)).orderBy(personnelTable.agency),
      db.select().from(preparednessTable).where(eq(preparednessTable.session_id, sessionId)).orderBy(preparednessTable.created_at),
      water
        ? db.select().from(floodedAreasTable).where(eq(floodedAreasTable.session_id, sessionId)).orderBy(desc(floodedAreasTable.created_at))
        : Promise.resolve([]),
      water
        ? db.select().from(waterLevelsTable).where(eq(waterLevelsTable.session_id, sessionId)).orderBy(waterLevelsTable.waterway_name)
        : Promise.resolve([]),
    ]);

    const areaUpdates = areas.length
      ? await db
          .select()
          .from(floodedAreaUpdatesTable)
          .where(inArray(floodedAreaUpdatesTable.flooded_area_id, areas.map((a) => a.id)))
          .orderBy(desc(floodedAreaUpdatesTable.updated_at))
      : [];

    return {
      session,
      isWaterEvent: water,
      incidents,
      vehicles,
      equipment,
      personnel: personnel.filter((p) => p.agency !== "MDRRMO"),
      preparedness,
      floodedAreas: areas.map((a) => ({ ...a, updates: areaUpdates.filter((u) => u.flooded_area_id === a.id) })),
      waterLevels,
      loadedAt: Date.now(),
    };
  },
  ["dashboard-v3"], // bump when the cached shape changes (v2: vehicles.show_on_wall, v3: sessions.alert_level)
  { tags: [DATA_TAG], revalidate: 3600 }
);

export type DashboardData = NonNullable<Awaited<ReturnType<typeof loadDashboard>>>;

/** Everything the wall dashboard shows for one event, in one request. */
export async function getDashboardData(sessionId: number): Promise<DashboardData | null> {
  await requireUser();
  return loadDashboard(sessionId);
}

const loadBoard = unstable_cache(
  async () => {
    const sessions = await db
      .select()
      .from(sessionsTable)
      .where(eq(sessionsTable.status, "active"))
      .orderBy(desc(sessionsTable.started_at));
    const sessionIds = sessions.map((s) => s.id);
    const [active, resolved] = await Promise.all([
      // Every open incident, even from a closed event, so nothing gets lost.
      db.select().from(incidentsTable).where(ne(incidentsTable.status, CLOSED_STATUS)).orderBy(desc(incidentsTable.created_at)),
      sessionIds.length
        ? db
            .select()
            .from(incidentsTable)
            .where(and(eq(incidentsTable.status, CLOSED_STATUS), inArray(incidentsTable.session_id, sessionIds)))
            .orderBy(desc(incidentsTable.resolved_at), desc(incidentsTable.created_at))
            .limit(300)
        : Promise.resolve([]),
    ]);
    return { sessions, active, resolved, loadedAt: Date.now() };
  },
  ["board-v1"],
  { tags: [DATA_TAG], revalidate: 3600 }
);

export type BoardData = Awaited<ReturnType<typeof loadBoard>>;

/** Open incidents plus the resolved ones from active events, for the incident board. */
export async function getIncidentBoard(): Promise<BoardData> {
  await requireUser();
  return loadBoard();
}

// --- KPI Logic ---

export async function getKpiData(
  timeRange: "daily" | "weekly" | "monthly" | "yearly"
) {
  await requireUser();
  let startTime = 0;
  // Day/week/month boundaries in Manila time (the server may run in UTC).
  const now = dayjs().tz(TIME_ZONE);

  if (timeRange === "daily") startTime = now.startOf("day").valueOf();
  else if (timeRange === "weekly") startTime = now.startOf("week").valueOf();
  else if (timeRange === "monthly") startTime = now.startOf("month").valueOf();
  else if (timeRange === "yearly") startTime = now.startOf("year").valueOf();

  const incidents = await db
    .select()
    .from(incidentsTable)
    .where(gte(incidentsTable.created_at, startTime));

  return incidents;
}

export async function getEventReportData(sessionId: number) {
  await requireUser();
  const session = await getSessionById(sessionId);
  if (!session) throw new Error("Session not found");

  const incidents = await getIncidents(sessionId);
  const personnel = await getPersonnel(sessionId);
  const vehicles = await getVehicles();
  const equipment = await getWaterRescueEquipment();
  const preparedness = await getPreparedness(sessionId);
  const floodedAreas = await getFloodedAreas(sessionId);
  const waterLevels = await getWaterLevels(sessionId);

  const waterLevelIds = waterLevels.map(w => w.id);
  const waterLevelUpdates = waterLevelIds.length > 0
    ? await db.select().from(waterLevelUpdatesTable).where(inArray(waterLevelUpdatesTable.water_level_id, waterLevelIds)).orderBy(desc(waterLevelUpdatesTable.updated_at))
    : [];

  const floodedAreaIds = floodedAreas.map(f => f.id);
  const floodedAreaUpdates = floodedAreaIds.length > 0
    ? await db.select().from(floodedAreaUpdatesTable).where(inArray(floodedAreaUpdatesTable.flooded_area_id, floodedAreaIds)).orderBy(desc(floodedAreaUpdatesTable.updated_at))
    : [];

  return {
    session,
    incidents,
    personnel,
    vehicles,
    equipment,
    preparedness,
    floodedAreas,
    waterLevels,
    floodedAreaUpdates,
    waterLevelUpdates,
  };
}