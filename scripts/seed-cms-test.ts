import { getDb, closeDb } from "../src/server/db";
import { adminCredentials } from "../src/server/db/schema";
import { hashPassword } from "../src/server/auth/crypto";
import { sql } from "drizzle-orm";
async function main() {
  if (
    !/^br-[a-z0-9-]+$/.test(process.env.CMS_TEST_BRANCH ?? "") ||
    process.env.CMS_TEST_SCHEMA_ONLY !== "true" ||
    new URL(process.env.DATABASE_URL!).hostname !==
      process.env.CMS_TEST_EXPECTED_HOST ||
    !process.env.CMS_TEST_PASSWORD
  )
    throw new Error(
      "Refusing to seed outside the dedicated verification branch.",
    );
  const db = getDb();
  // This endpoint belongs only to the disposable schema-only verification branch.
  await db.execute(
    sql`TRUNCATE subjects, chapters, topics, pages, page_drafts, published_snapshots, internal_links, snapshot_media, media_assets, recycle_entries, url_redirects, cms_state, admin_credentials, admin_sessions, login_limits CASCADE`,
  );
  const passwordHash = await hashPassword(process.env.CMS_TEST_PASSWORD);
  await db
    .insert(adminCredentials)
    .values({ id: 1, passwordHash })
    .onConflictDoUpdate({ target: adminCredentials.id, set: { passwordHash } });
  console.log(
    "Isolated verification administrator configured. Production credentials untouched.",
  );
}
main()
  .catch(() => {
    console.error("Isolated test setup failed.");
    process.exitCode = 1;
  })
  .finally(closeDb);
