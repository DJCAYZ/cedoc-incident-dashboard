import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// Reuse one pool across hot reloads in dev and across requests on a warm
// serverless instance, instead of opening new connections every time.
const globalForDb = globalThis as unknown as { pgPool?: Pool };

const pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 10_000,
  });

globalForDb.pgPool = pool;

export const db = drizzle(pool);
