import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { authConfig } from "./env";
import { getDb } from "./db";
import {
  CmsError,
  ConfigurationError,
  invariant,
  reportServerFailure,
} from "./errors";
import { csrfToken, equalToken } from "./auth/crypto";
import { createAuthStore, type AdminPrincipal } from "./auth/service";
export const cookieName = (secure: boolean) =>
  secure ? "__Host-mathos_admin" : "mathos_admin";
export const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
  Vary: "Cookie",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
};
export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: privateHeaders });
}
// Public data may use the server publication cache, but browsers/CDNs must
// revalidate each response so unpublication cannot linger in an independent TTL.
export function publicJson(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "CDN-Cache-Control": "no-store",
      "Vercel-CDN-Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export function verifyOrigin(
  request: Request,
  expected: string,
  multipart = false,
) {
  invariant(
    request.headers.get("origin") === expected,
    403,
    "Invalid request origin.",
  );
  const site = request.headers.get("sec-fetch-site");
  invariant(
    !site || site === "same-origin" || site === "none",
    403,
    "Cross-site request rejected.",
  );
  invariant(
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ===
      (multipart ? "multipart/form-data" : "application/json"),
    415,
    multipart ? "Use multipart/form-data." : "Use application/json.",
  );
}
export async function readJson(
  request: Request,
  maxBytes = 524288,
): Promise<unknown> {
  const contentLength = request.headers.get("content-length");
  invariant(
    !contentLength ||
      (Number.isFinite(Number(contentLength)) &&
        Number(contentLength) <= maxBytes),
    413,
    "Request body is too large.",
  );
  invariant(request.body, 400, "JSON body required.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new CmsError(413, "Request body is too large.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new CmsError(400, "Invalid JSON.");
  }
}
export async function requireAdmin(
  request: NextRequest,
  multipart = false,
): Promise<AdminPrincipal> {
  invariant(
    request.cookies.get("mathos_admin")?.value ||
      request.cookies.get("__Host-mathos_admin")?.value,
    401,
    "Authentication required.",
  );
  const config = authConfig();
  const token = request.cookies.get(cookieName(config.secure))?.value;
  invariant(token, 401, "Authentication required.");
  if (!["GET", "HEAD"].includes(request.method)) {
    verifyOrigin(request, config.origin, multipart);
    invariant(
      equalToken(
        request.headers.get("x-csrf-token") ?? "",
        csrfToken(config.secret, token),
      ),
      403,
      "Invalid CSRF token.",
    );
  }
  return createAuthStore(getDb(), config.secret).authenticate(token);
}
export function withErrors(
  handler: (request: NextRequest) => Promise<NextResponse>,
) {
  return async (request: NextRequest) => {
    try {
      return await handler(request);
    } catch (error) {
      if (error instanceof CmsError) {
        if (error instanceof ConfigurationError)
          reportServerFailure(error, "API");
        const response = json({ error: error.message }, error.status);
        if (error.retryAfter)
          response.headers.set("Retry-After", String(error.retryAfter));
        return response;
      }
      if (error instanceof ZodError)
        return json(
          {
            error: "Invalid input.",
            issues: error.issues.map((i) => ({ path: i.path, code: i.code })),
          },
          400,
        );
      let cause: unknown = error;
      for (
        let depth = 0;
        depth < 5 && cause && typeof cause === "object";
        depth++
      ) {
        if (
          "code" in cause &&
          ["23505", "23503", "23514"].includes(String(cause.code))
        )
          return json(
            { error: "Content conflicts with existing data or constraints." },
            409,
          );
        cause = "cause" in cause ? cause.cause : null;
      }
      const failure = reportServerFailure(error, "API");
      return json({ error: failure.message, code: failure.code }, 503);
    }
  };
}
