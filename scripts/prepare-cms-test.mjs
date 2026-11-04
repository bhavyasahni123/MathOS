import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { randomBytes } from "node:crypto";
try {
  if (existsSync(".env.cms-test")) {
    console.error("An isolated test environment already exists. Reuse it or run npm.cmd run test:cms:cleanup before creating another branch.");
    process.exitCode = 1;
    process.exit();
  }
  const link = JSON.parse(readFileSync(".neon", "utf8"));
  if (!/^[a-z0-9-]+$/.test(link.projectId) || !/^[a-zA-Z0-9_-]+$/.test(link.branch ?? "production")) throw new Error();
  const command = process.platform === "win32" ? "neon.cmd" : "neon";
  const expires = new Date(Date.now() + 6 * 3600000).toISOString();
  // Capture the CLI's JSON: branch creation can include connection passwords.
  const output = execSync(
    `${command} branches create --name mathos-cms-verification-${Date.now()} --parent ${link.branch ?? "production"} --schema-only --project-id ${link.projectId} --expires-at ${expires} -o json`,
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  const result = JSON.parse(output);
  const branch = result.branch;
  if (
    branch.init_source !== "parent-schema" ||
    branch.protected ||
    branch.default ||
    !branch.name.startsWith("mathos-cms-verification-")
  )
    throw new Error();
  const direct = new URL(result.connection_uris[0].connection_uri);
  direct.searchParams.set("sslmode", "verify-full");
  const production = existsSync(".env.local")
    ? parseEnv(readFileSync(".env.local", "utf8"))
    : {};
  const env = {
    DATABASE_URL: direct.toString(),
    DATABASE_URL_POOLED: direct.toString(),
    DATABASE_URL_UNPOOLED: direct.toString(),
    DATABASE_MIGRATION_URL: direct.toString(),
    APP_ORIGIN: "http://127.0.0.1:3111",
    AUTH_SECRET: randomBytes(32).toString("hex"),
    CMS_TEST_PASSWORD: randomBytes(24).toString("base64url"),
    CMS_TEST_BRANCH: branch.id,
    CMS_TEST_EXPECTED_HOST: direct.hostname,
    CMS_TEST_SCHEMA_ONLY: "true",
    CMS_TEST_DIST_DIR: ".next-cms-test",
    CLOUDINARY_CLOUD_NAME: production.CLOUDINARY_CLOUD_NAME ?? "",
    CLOUDINARY_API_KEY: production.CLOUDINARY_API_KEY ?? "",
    CLOUDINARY_API_SECRET: production.CLOUDINARY_API_SECRET ?? "",
  };
  writeFileSync(
    ".env.cms-test",
    Object.entries(env)
      .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
      .join("\n") + "\n",
    { mode: 0o600 },
  );
  console.log(
    `Created schema-only verification branch ${branch.id}, expiring in six hours. Connection values were saved privately.`,
  );
} catch {
  console.error(
    "Could not create an isolated CMS test branch. Check the .neon link and run neon login locally. No production data was seeded.",
  );
  process.exitCode = 1;
}
