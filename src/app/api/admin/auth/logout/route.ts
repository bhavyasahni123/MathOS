import { getDb } from "@/server/db";
import { authConfig } from "@/server/env";
import { createAuthStore } from "@/server/auth/service";
import { cookieName, json, requireAdmin, withErrors } from "@/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const POST = withErrors(async (request) => {
  await requireAdmin(request);
  const config = authConfig();
  await createAuthStore(getDb(), config.secret).logout(
    request.cookies.get(cookieName(config.secure))!.value,
  );
  const response = json({ authenticated: false });
  response.cookies.set(cookieName(config.secure), "", {
    httpOnly: true,
    secure: config.secure,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
});
