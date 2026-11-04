import { defineConfig } from "@playwright/test";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
const env = Object.fromEntries(
  Object.entries(parseEnv(readFileSync(".env.cms-test", "utf8"))).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  ),
);
if (
  !/^br-[a-z0-9-]+$/.test(env.CMS_TEST_BRANCH ?? "") ||
  (env.CMS_TEST_SCHEMA_ONLY !== "true" && env.CMS_TEST_DATA_COPY !== "true") ||
  !env.CMS_TEST_PASSWORD
)
  throw new Error("Configure only the isolated CMS test branch first.");
export default defineConfig({
  testDir: "./tests",
  testMatch: "cms-browser.spec.ts",
  outputDir: "test-results/cms",
  workers: 1,
  timeout: 300000,
  expect: { timeout: 30000 },
  use: {
    baseURL: "http://127.0.0.1:3111",
    channel: "chrome",
    headless: true,
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3111",
    url: "http://127.0.0.1:3111/admin/login",
    reuseExistingServer: false,
    timeout: 180000,
    env,
  },
});
