import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "../db";
import { authConfig } from "../env";
import { CmsError, reportServerFailure } from "../errors";
import { cookieName } from "../http";
import { createAuthStore } from "./service";
// Layouts and pages share a check only within this server render. React clears
// this memoization between requests; sessions are never cached across users.
export const requireAdminPage = cache(async function requireAdminPage() {
  const jar = await cookies();
  // Anonymous navigation must work even before owner configuration exists.
  // Cookie presence never grants access; configuration and DB validation follow.
  if (!jar.get("mathos_admin")?.value && !jar.get("__Host-mathos_admin")?.value)
    redirect("/admin/login");
  try {
    const config = authConfig();
    const token = jar.get(cookieName(config.secure))?.value;
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token))
      throw new CmsError(401, "Authentication required.");
    return await createAuthStore(getDb(), config.secret).authenticate(token);
  } catch (error) {
    if (error instanceof CmsError && error.status === 401)
      redirect("/admin/login");
    const failure = reportServerFailure(error, "admin page");
    throw new Error(failure.message);
  }
});
