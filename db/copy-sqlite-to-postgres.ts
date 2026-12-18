/**
 * One-time copy of the old SQLite database (local.db) into Postgres.
 *
 *   npm run db:copy-sqlite -- path/to/local.db
 *
 * Writes to DATABASE_URL. Run `npm run db:migrate` first so the tables exist.
 * Refuses to run if the Postgres tables already have data. Everything is copied
 * in one transaction, so a failure leaves Postgres untouched.
 */
import "dotenv/config";
import { createClient } from "@libsql/client";
import { Client } from "pg";

// Parents before children, so foreign keys are satisfied.
const TABLES = [
  "sessions",
  "vehicles",
  "water_rescue_equipment",
  "incidents",
  "personnel",
  "preparedness",
  "flooded_areas",
  "flooded_area_updates",
  "water_levels",
  "water_level_updates",
];

async function main() {
  const sqlitePath = process.argv[2];
  if (!sqlitePath) throw new Error("Usage: npm run db:copy-sqlite -- path/to/local.db");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");

  const sqlite = createClient({ url: `file:${sqlitePath}` });
  const pg = new Client({ connectionString: process.env.DATABASE_URL });
  await pg.connect();

  try {
    for (const table of TABLES) {
      const { rows } = await pg.query(`SELECT COUNT(*)::int AS n FROM "${table}"`);
      if (rows[0].n > 0) {
        throw new Error(`Postgres table "${table}" already has ${rows[0].n} rows. Not copying over existing data.`);
      }
    }

    await pg.query("BEGIN");
    for (const table of TABLES) {
      const pgCols = new Set(
        (
          await pg.query(
            "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1",
            [table]
          )
        ).rows.map((r) => r.column_name as string)
      );

      const result = await sqlite.execute(`SELECT * FROM "${table}" ORDER BY id`);
      const cols = result.columns.filter((c) => pgCols.has(c));
      const skipped = result.columns.filter((c) => !pgCols.has(c));
      if (skipped.length) console.warn(`  ${table}: skipping columns not in Postgres: ${skipped.join(", ")}`);

      const colList = cols.map((c) => `"${c}"`).join(", ");
      const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
      for (const row of result.rows) {
        await pg.query(
          `INSERT INTO "${table}" (${colList}) VALUES (${placeholders})`,
          cols.map((c) => row[c])
        );
      }

      // Continue new ids after the highest copied id.
      await pg.query(
        `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 0) + 1, false)`
      );
      console.log(`  ${table}: ${result.rows.length} rows`);
    }
    await pg.query("COMMIT");
    console.log("Done.");
  } catch (err) {
    await pg.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    await pg.end();
    sqlite.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
