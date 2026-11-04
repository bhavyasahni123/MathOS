import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { randomBytes } from "node:crypto";
import { getDb, closeDb } from "../src/server/db";
import { adminCredentials } from "../src/server/db/schema";
import { hashPassword } from "../src/server/auth/crypto";
import { sql } from "drizzle-orm";

async function main() {
  const source = parseEnv(readFileSync(".env.hierarchy-test", "utf8"));
  if (
    existsSync(".env.cms-test") ||
    !/^br-[a-z0-9-]+$/.test(source.HIERARCHY_TEST_BRANCH ?? "") ||
    source.HIERARCHY_TEST_BRANCH !== process.env.HIERARCHY_TEST_BRANCH ||
    new URL(source.DATABASE_URL!).hostname !==
      new URL(process.env.DATABASE_URL!).hostname
  )
    throw new Error();
  const password = randomBytes(24).toString("base64url");
  await getDb()
    .insert(adminCredentials)
    .values({ id: 1, passwordHash: await hashPassword(password) })
    .onConflictDoUpdate({
      target: adminCredentials.id,
      set: {
        passwordHash: await hashPassword(password),
        version: sql`${adminCredentials.version} + 1`,
      },
    });
  const env = {
    ...source,
    APP_ORIGIN: "http://127.0.0.1:3111",
    AUTH_SECRET: randomBytes(32).toString("hex"),
    CMS_TEST_PASSWORD: password,
    CMS_TEST_BRANCH: source.HIERARCHY_TEST_BRANCH!,
    CMS_TEST_DATA_COPY: "true",
    CMS_TEST_DIST_DIR: ".next-cms-test",
    CLOUDINARY_CLOUD_NAME: "",
    CLOUDINARY_API_KEY: "",
    CLOUDINARY_API_SECRET: "",
  };
  writeFileSync(
    ".env.cms-test",
    Object.entries(env)
      .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
      .join("\n") + "\n",
    { mode: 0o600 },
  );
  console.log(
    "Synthetic browser password configured only on the migrated data-copy branch. Production password untouched.",
  );
}
main()
  .catch(() => {
    console.error(
      "Refused/failed isolated hierarchy browser setup. No credentials printed.",
    );
    process.exitCode = 1;
  })
  .finally(closeDb);
