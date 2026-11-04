import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db";
import { authConfig } from "@/server/env";
import { createAuthStore } from "@/server/auth/service";
import {
  cookieName,
  json,
  readJson,
  verifyOrigin,
  withErrors,
} from "@/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const POST = withErrors(async (request: NextRequest) => {
  const config = authConfig();
  verifyOrigin(request, config.origin);
  const input = z
    .object({ password: z.string().min(1) })
    .strict()
    .parse(await readJson(request));
  const session = await createAuthStore(getDb(), config.secret).login(
    input.password,
    request.cookies.get(cookieName(config.secure))?.value,
  );
  const response = json({
    authenticated: true,
    csrfToken: session.csrfToken,
    expiresAt: session.expiresAt,
  });
  response.cookies.set(cookieName(config.secure), session.token, {
    httpOnly: true,
    secure: config.secure,
    sameSite: "strict",
    path: "/",
    expires: session.expiresAt,
  });
  return response;
});
