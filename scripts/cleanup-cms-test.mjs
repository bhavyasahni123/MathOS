import { execSync } from "node:child_process";
import { readFileSync, unlinkSync } from "node:fs";
import { parseEnv } from "node:util";
try {
  const env = parseEnv(readFileSync(".env.cms-test", "utf8"));
  const link = JSON.parse(readFileSync(".neon", "utf8"));
  if (!/^br-[a-z0-9-]+$/.test(env.CMS_TEST_BRANCH ?? "") || !/^[a-z0-9-]+$/.test(link.projectId) || env.CMS_TEST_SCHEMA_ONLY !== "true") throw new Error();
  const cli = process.platform === "win32" ? "neon.cmd" : "neon";
  const options = {encoding: "utf8", stdio: ["ignore", "pipe", "pipe"]};
  const output = execSync(`${cli} branches get ${env.CMS_TEST_BRANCH} --project-id ${link.projectId} -o json`, options);
  const result = JSON.parse(output);
  const branch = result.branch ?? result;
  if (branch.id !== env.CMS_TEST_BRANCH || !branch.name.startsWith("mathos-cms-verification-") || branch.protected || branch.default || branch.init_source !== "parent-schema") throw new Error();
  execSync(`${cli} branches delete ${branch.id} --project-id ${link.projectId}`, options);
  unlinkSync(".env.cms-test");
  console.log("Deleted the disposable CMS verification branch and local test connection file.");
} catch {
  console.error("Cleanup could not verify/delete the disposable branch. No production branch deletion was attempted. Check Neon locally; temporary branches expire automatically.");
  process.exitCode = 1;
}
