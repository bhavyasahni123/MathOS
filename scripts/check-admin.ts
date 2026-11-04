import { getDb, closeDb } from "../src/server/db";
import { adminCredentials } from "../src/server/db/schema";
import { adminSetupIssues } from "../src/server/env";
import { reportServerFailure } from "../src/server/errors";
async function main() {
  const issues = adminSetupIssues();
  if (issues.length) {
    for (const issue of issues)
      console.error(`${issue.code}: ${issue.message}`);
    process.exitCode = 1;
    return;
  }
  const [credential] = await getDb()
    .select({ id: adminCredentials.id })
    .from(adminCredentials);
  if (!credential) {
    console.error(
      "ADMIN_PASSWORD_MISSING: Run npm.cmd run admin:setup in your terminal.",
    );
    process.exitCode = 1;
    return;
  }
  console.log(
    "Admin configuration, database schema, and password hash are ready. Open APP_ORIGIN/admin.",
  );
}
main()
  .catch((error) => {
    reportServerFailure(error, "admin check");
    process.exitCode = 1;
  })
  .finally(closeDb);
