import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
try {
  const link = JSON.parse(readFileSync(".neon", "utf8"));
  if (
    !/^[a-z0-9-]+$/.test(link.projectId) ||
    !/^[a-zA-Z0-9_-]+$/.test(link.branch)
  )
    throw new Error();
  const cli = process.platform === "win32" ? "neon.cmd" : "neon";
  const run = (command) =>
    execSync(command, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (process.argv.includes("--cleanup")) {
    const env = parseEnv(readFileSync(".env.hierarchy-test", "utf8"));
    if (!/^br-[a-z0-9-]+$/.test(env.HIERARCHY_TEST_BRANCH ?? ""))
      throw new Error();
    const result = JSON.parse(
      run(
        `${cli} branches get ${env.HIERARCHY_TEST_BRANCH} --project-id ${link.projectId} -o json`,
      ),
    );
    const branch = result.branch ?? result;
    if (
      branch.default ||
      branch.protected ||
      !branch.name.startsWith("mathos-hierarchy-verification-")
    )
      throw new Error();
    run(`${cli} branches delete ${branch.id} --project-id ${link.projectId}`);
    unlinkSync(".env.hierarchy-test");
    if (existsSync(".env.hierarchy-test-baseline"))
      unlinkSync(".env.hierarchy-test-baseline");
    if (existsSync(".env.cms-test")) {
      const browser = parseEnv(readFileSync(".env.cms-test", "utf8"));
      if (browser.CMS_TEST_BRANCH === branch.id) unlinkSync(".env.cms-test");
    }
    console.log(
      "Deleted isolated hierarchy verification branch and connection file.",
    );
  } else if (process.argv.includes("--backup")) {
    const expires = new Date(Date.now() + 7 * 24 * 3600000).toISOString();
    const result = JSON.parse(
      run(
        `${cli} branches create --name mathos-hierarchy-backup-${Date.now()} --parent ${link.branch} --project-id ${link.projectId} --expires-at ${expires} -o json`,
      ),
    );
    if (result.branch.default || result.branch.protected) throw new Error();
    writeFileSync(
      ".env.hierarchy-backup",
      `BRANCH_ID=${result.branch.id}\nEXPIRES_AT=${expires}\n`,
      { mode: 0o600 },
    );
    console.log(
      `Created pre-migration backup branch ${result.branch.id}, expiring ${expires}. No connection values printed.`,
    );
  } else {
    if (existsSync(".env.hierarchy-test")) throw new Error();
    const expires = new Date(Date.now() + 6 * 3600000).toISOString();
    const result = JSON.parse(
      run(
        `${cli} branches create --name mathos-hierarchy-verification-${Date.now()} --parent ${link.branch} --project-id ${link.projectId} --expires-at ${expires} -o json`,
      ),
    );
    if (result.branch.default || result.branch.protected) throw new Error();
    const url = new URL(result.connection_uris[0].connection_uri);
    url.searchParams.set("sslmode", "verify-full");
    const env = {
      DATABASE_URL: url.toString(),
      DATABASE_URL_POOLED: url.toString(),
      DATABASE_URL_UNPOOLED: url.toString(),
      DATABASE_MIGRATION_URL: url.toString(),
      HIERARCHY_TEST_BRANCH: result.branch.id,
    };
    writeFileSync(
      ".env.hierarchy-test",
      Object.entries(env)
        .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
        .join("\n") + "\n",
      { mode: 0o600 },
    );
    console.log(
      `Created isolated data-copy verification branch ${result.branch.id}. Connection details saved privately; expires in six hours.`,
    );
  }
} catch {
  console.error(
    "Hierarchy branch operation failed. Check Neon CLI login and local branch files. No credentials printed.",
  );
  process.exitCode = 1;
}
