import { pgTable, integer, bigint, text, doublePrecision, boolean, index } from 'drizzle-orm/pg-core';

// Timestamps are stored as epoch milliseconds (Date.now()), which overflow a
// 32-bit integer, so they use bigint in "number" mode.
const epochMs = () => bigint({ mode: 'number' });

export const sessionsTable = pgTable("sessions", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  name: text().notNull(),
  type: text().notNull().default('daily'),
  status: text().notNull().default('active'),
  // Emergency alert level: 'white' | 'yellow' | 'blue' | 'red' (lib/alert-levels.ts)
  alert_level: text().notNull().default('white'),
  started_at: epochMs().notNull(),
  closed_at: epochMs(),
});

export const incidentsTable = pgTable("incidents", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  session_id: integer().references(() => sessionsTable.id),
  name: text().notNull(),
  type: text().notNull().default('Other'),
  severity: text().notNull().default('🟢 Normal'),
  location: text().notNull(),
  barangay: text().notNull().default('Unknown'),
  latitude: doublePrecision(),
  longitude: doublePrecision(),
  status: text().notNull().default('Reported'),
  responding_unit: text().notNull().default('None'),
  casualties_dead: integer().notNull().default(0),
  casualties_injured: integer().notNull().default(0),
  casualties_missing: integer().notNull().default(0),
  evacuated_families: integer().notNull().default(0),
  evacuated_individuals: integer().notNull().default(0),
  details: text().notNull().default(""),
  call_taker: text().notNull().default('Unknown'),
  responder: text().notNull().default('Unknown'),
  caller_name: text().default(""),
  caller_phone: text().default(""),
  caller_age: integer(),
  created_at: epochMs().notNull(),
  resolved_at: epochMs(),
});

// Dynamic vehicles — each row is one vehicle type (e.g. Ambulance, Rescue Boat, Rescue Truck)
export const vehiclesTable = pgTable("vehicles", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  name: text().notNull(),
  active: integer().notNull().default(0),
  total: integer().notNull().default(0),
  // Listed under "Resources out" on the wall dashboard. KPI totals count every vehicle.
  show_on_wall: boolean().notNull().default(true),
});

// Dynamic water rescue equipment — each row is one item type (e.g. Vest, Helmet, Floater)
export const waterRescueEquipmentTable = pgTable("water_rescue_equipment", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  name: text().notNull(),
  quantity: integer().notNull().default(0),
  deployed: integer().notNull().default(0),
});

// Personnel by agency — deployed/available per session
export const personnelTable = pgTable("personnel", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  session_id: integer().references(() => sessionsTable.id),
  agency: text().notNull(),
  deployed: integer().notNull().default(0),
  available: integer().notNull().default(0),
});

// Disaster preparedness measures — title + description per session
export const preparednessTable = pgTable("preparedness", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  session_id: integer().references(() => sessionsTable.id),
  title: text().notNull(),
  description: text().notNull(),
  created_at: epochMs().notNull(),
});

// Flooded areas — per session, for typhoon/rain events
export const floodedAreasTable = pgTable("flooded_areas", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  session_id: integer().references(() => sessionsTable.id),
  barangay: text().notNull(),
  area_description: text().notNull(),
  severity: text().notNull().default('Moderate'),
  depth_meters: doublePrecision().notNull().default(0),
  flood_time: epochMs(),
  created_at: epochMs().notNull(),
});

// Flooded area updates (history) — 'Stable', 'Rising', 'Subsiding', 'Subsided'
export const floodedAreaUpdatesTable = pgTable("flooded_area_updates", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  flooded_area_id: integer().references(() => floodedAreasTable.id, { onDelete: 'cascade' }),
  status: text().notNull(),
  updated_at: epochMs().notNull(),
});

// Water levels — manual entry for waterways, per session
export const waterLevelsTable = pgTable("water_levels", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  session_id: integer().references(() => sessionsTable.id),
  waterway_name: text().notNull(),
  level_meters: doublePrecision().notNull().default(0),
  status: text().notNull().default('Normal'),
  updated_at: epochMs().notNull(),
});

// Water level updates (history) — tracks all logged levels per water level entry
export const waterLevelUpdatesTable = pgTable("water_level_updates", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  water_level_id: integer().references(() => waterLevelsTable.id, { onDelete: 'cascade' }),
  level_meters: doublePrecision().notNull(),
  status: text().notNull(),
  updated_at: epochMs().notNull(),
});

// --- Accounts ---

// role: 'admin' (CEDOC: everything, incl. managing accounts) or 'encoder' (incidents only)
export const usersTable = pgTable("users", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  username: text().notNull().unique(),
  display_name: text().notNull(),
  password_hash: text().notNull(),
  role: text().notNull().default('encoder'),
  active: boolean().notNull().default(true),
  created_at: epochMs().notNull(),
  last_login_at: epochMs(),
});

// Login sessions. `id` is the SHA-256 hash of the token in the user's cookie,
// so a leaked database row can't be used to log in.
export const userSessionsTable = pgTable("user_sessions", {
  id: text().primaryKey(),
  user_id: integer().notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  expires_at: epochMs().notNull(),
  created_at: epochMs().notNull(),
}, (t) => [index("user_sessions_user_id_idx").on(t.user_id)]);
