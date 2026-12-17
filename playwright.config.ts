import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: ["public-smoke.spec.ts", "interactive-browser.spec.ts"],
  outputDir: "test-results/public",
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL: "http://127.0.0.1:3107",
    channel: "chrome",
    headless: true,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm.cmd run start -- --hostname 127.0.0.1 --port 3107",
    url: "http://127.0.0.1:3107",
    reuseExistingServer: false,
    env: {
      APP_ORIGIN: "",
      AUTH_SECRET: "",
      DATABASE_URL: "",
      DATABASE_URL_POOLED: "",
      DATABASE_URL_UNPOOLED: "",
      DATABASE_MIGRATION_URL: "",
    },
  },
});
