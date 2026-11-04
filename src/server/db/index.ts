import "server-only";
import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";
import { databaseUrl } from "../env";
import { attachDatabasePool } from "@vercel/functions";
export type Database = NodePgDatabase<typeof schema>;
let database: Database | undefined;
let databasePool: Pool | undefined;
export function secureConnectionString(value: string) {
  const url = databaseUrl(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!local) url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}
export async function closeDb() {
  if (databasePool) await databasePool.end();
  database = undefined;
  databasePool = undefined;
}
export function getDb(): Database {
  if (!database) {
    const configuredUrl = databaseUrl().toString();
    const pool = new Pool({
      connectionString: secureConnectionString(configuredUrl),
      max: 5,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 20000,
      statement_timeout: 15000,
    });
    pool.on("error", () => console.error("Database pool connection failed."));
    if (process.env.VERCEL) attachDatabasePool(pool);
    database = drizzle(pool, { schema });
    databasePool = pool;
  }
  return database;
}
