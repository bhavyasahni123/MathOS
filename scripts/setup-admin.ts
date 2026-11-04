import { emitKeypressEvents } from "node:readline";
import { eq, sql } from "drizzle-orm";
import { getDb, closeDb } from "../src/server/db";
import { adminCredentials, adminSessions } from "../src/server/db/schema";
import { hashPassword } from "../src/server/auth/crypto";

async function hidden(prompt: string): Promise<string> {
  if (!process.stdin.isTTY)
    throw new Error(
      "Run in an interactive terminal; password input must not be piped or passed in arguments.",
    );
  process.stdout.write(prompt);
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return new Promise((resolve, reject) => {
    let value = "";
    const done = () => {
      process.stdin.removeListener("keypress", key);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write("\n");
    };
    const key = (
      text: string | undefined,
      info: { name?: string; ctrl?: boolean },
    ) => {
      if (info.ctrl && info.name === "c") {
        done();
        reject(new Error("Cancelled."));
      } else if (info.name === "return" || info.name === "enter") {
        done();
        resolve(value);
      } else if (info.name === "backspace") value = value.slice(0, -1);
      else if (text && !info.ctrl && !/[\x00-\x1f\x7f]/.test(text))
        value += text;
    };
    process.stdin.on("keypress", key);
  });
}
async function main() {
  const reset = process.argv.includes("--reset");
  const db = getDb();
  const [existing] = await db
    .select({ id: adminCredentials.id })
    .from(adminCredentials);
  if (existing && !reset)
    throw new Error(
      "Admin is already configured. Use npm run admin:password to rotate the password and revoke all sessions.",
    );
  const password = await hidden("New admin password: ");
  const confirmation = await hidden("Confirm password: ");
  if (password !== confirmation) throw new Error("Passwords do not match.");
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    if (reset) {
      const [updated] = await tx
        .update(adminCredentials)
        .set({
          passwordHash,
          version: sql`${adminCredentials.version} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(adminCredentials.id, 1))
        .returning({ id: adminCredentials.id });
      if (!updated)
        throw new Error(
          "Admin is not configured. Run npm run admin:setup first.",
        );
      await tx.delete(adminSessions);
    } else await tx.insert(adminCredentials).values({ id: 1, passwordHash });
  });
  process.stdout.write(
    reset
      ? "Password rotated; all sessions revoked.\n"
      : "Admin password hash configured.\n",
  );
}
main()
  .catch((error) => {
    console.error(
      error instanceof Error && !("code" in error) && !("cause" in error)
        ? error.message
        : "Admin configuration failed. Check database configuration.",
    );
    process.exitCode = 1;
  })
  .finally(closeDb);
