import { createMediaStore } from "@/server/media";
import { getDb } from "@/server/db";
import { json, requireAdmin, withErrors } from "@/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const DELETE = withErrors(async (request) =>
  json(
    await createMediaStore(getDb(), await requireAdmin(request)).remove(
      request.nextUrl.pathname.split("/").at(-1)!,
    ),
  ),
);
