import { authConfig } from "@/server/env";
import { csrfToken } from "@/server/auth/crypto";
import { cookieName, json, requireAdmin, withErrors } from "@/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = withErrors(async (request) => {
  await requireAdmin(request);
  const config = authConfig();
  return json({
    authenticated: true,
    csrfToken: csrfToken(
      config.secret,
      request.cookies.get(cookieName(config.secure))!.value,
    ),
  });
});
