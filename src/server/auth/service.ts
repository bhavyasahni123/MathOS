import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import type { Database } from "../db";
import { adminCredentials, adminSessions, loginLimits } from "../db/schema";
import { CmsError, invariant } from "../errors";
import { csrfToken, newToken, tokenHash, verifyPassword } from "./crypto";
const principalBrand = Symbol("verified-admin-session");
export type AdminPrincipal = { sessionId: string; [principalBrand]: true };
export function assertAdmin(principal: AdminPrincipal) {
  invariant(
    principal?.[principalBrand] === true,
    401,
    "Authentication required.",
  );
}
export const SESSION_HOURS = 12;
export const IDLE_MINUTES = 60;
export function createAuthStore(
  db: Database,
  secret: string,
  clock: () => Date = () => new Date(),
) {
  return {
    async login(password: string, previousToken?: string) {
      const now = clock();
      const resetAt = new Date(now.getTime() + 15 * 60000);
      // Atomic and shared by every instance; never trusts spoofable forwarding headers.
      const [limit] = await db
        .insert(loginLimits)
        .values({ key: "single-author-login", attempts: 1, resetAt })
        .onConflictDoUpdate({
          target: loginLimits.key,
          set: {
            attempts: sql`case when ${loginLimits.resetAt} <= ${now} then 1 else least(${loginLimits.attempts} + 1, 100000) end`,
            resetAt: sql`case when ${loginLimits.resetAt} <= ${now} then ${resetAt} else ${loginLimits.resetAt} end`,
          },
        })
        .returning();
      if (limit.attempts > 10)
        throw new CmsError(
          429,
          "Too many login attempts. Try again later.",
          Math.max(
            1,
            Math.ceil((limit.resetAt.getTime() - now.getTime()) / 1000),
          ),
        );
      const [credential] = await db
        .select()
        .from(adminCredentials)
        .where(eq(adminCredentials.id, 1));
      invariant(credential, 503, "Admin authentication is not configured.");
      invariant(
        typeof password === "string" &&
          (await verifyPassword(credential.passwordHash, password)),
        401,
        "Invalid credentials.",
      );
      const token = newToken();
      const expiresAt = new Date(now.getTime() + SESSION_HOURS * 3600000);
      await db.transaction(async (tx) => {
        // Password resets and login must agree on the credential version.
        const [current] = await tx
          .select()
          .from(adminCredentials)
          .where(eq(adminCredentials.id, 1))
          .for("update");
        invariant(
          current.version === credential.version,
          401,
          "Invalid credentials.",
        );
        if (previousToken)
          await tx
            .delete(adminSessions)
            .where(eq(adminSessions.tokenHash, tokenHash(previousToken)));
        await tx.insert(adminSessions).values({
          tokenHash: tokenHash(token),
          credentialVersion: credential.version,
          expiresAt,
          lastSeenAt: now,
          createdAt: now,
        });
      });
      return { token, expiresAt, csrfToken: csrfToken(secret, token) };
    },
    async authenticate(token: string | undefined): Promise<AdminPrincipal> {
      invariant(
        token && /^[A-Za-z0-9_-]{43}$/.test(token),
        401,
        "Authentication required.",
      );
      const now = clock();
      const [session] = await db
        .update(adminSessions)
        .set({ lastSeenAt: now })
        .where(
          and(
            eq(adminSessions.tokenHash, tokenHash(token)),
            // Check the current credential version in the same statement as
            // the session touch, preserving immediate logout/reset revocation.
            eq(
              adminSessions.credentialVersion,
              sql`(
              select ${adminCredentials.version} from ${adminCredentials}
              where ${adminCredentials.id} = ${adminSessions.credentialId}
            )`,
            ),
            gt(adminSessions.expiresAt, now),
            gt(
              adminSessions.lastSeenAt,
              new Date(now.getTime() - IDLE_MINUTES * 60000),
            ),
          ),
        )
        .returning({ id: adminSessions.id });
      invariant(session, 401, "Session expired or invalid.");
      return { sessionId: session.id, [principalBrand]: true };
    },
    async logout(token: string) {
      await db
        .delete(adminSessions)
        .where(eq(adminSessions.tokenHash, tokenHash(token)));
    },
  };
}
