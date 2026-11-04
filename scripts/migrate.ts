import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { secureConnectionString } from "../src/server/db";
import { migrationConnectionValue } from "../src/server/db/connection-options";
import { reportServerFailure } from "../src/server/errors";
async function main() {
  const url = migrationConnectionValue();
  const pool = new Pool({
    connectionString: secureConnectionString(url),
    max: 1,
  });
  try {
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
    console.log("Database migrations applied.");
  } finally {
    await pool.end();
  }
}
main().catch((error) => {
  reportServerFailure(error, "migration");
  process.exitCode = 1;
});
