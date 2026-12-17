import { invalidatePublishedContent } from "@/server/content/published-cache";
import type { NextRequest } from "next/server";
import { getDb } from "@/server/db";
import { createAdminStore } from "@/server/content/admin";
import { json, readJson, requireAdmin, withErrors } from "@/server/http";
import { kindSchema, publishSchema, uuid } from "@/server/validation";
import { z } from "zod";
import { CmsError } from "@/server/errors";
import { mediaConfigured } from "@/server/media";
import { authConfig } from "@/server/env";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const handler = withErrors(async (request) => {
  const principal = await requireAdmin(request);
  const store = createAdminStore(getDb(), principal);
  const path = request.nextUrl.pathname.slice("/api/admin/".length).split("/");
  const [resource, id, action] = path;
  const method = request.method;
  if (path.length === 1) {
    if (resource === "settings" && method === "GET") {
      const config = authConfig();
      return json({
        database: true,
        cloudinary: mediaConfigured(),
        origin: config.origin,
        secureCookies: config.secure,
      });
    }
    if (resource === "dashboard" && method === "GET")
      return json(await store.dashboard());
    if (resource === "hierarchy" && method === "GET")
      return json(await store.hierarchy());
    if (resource === "entities" && method === "POST")
      return json(
        await store.create(
          (await readJson(request)) as Parameters<typeof store.create>[0],
        ),
        201,
      );
    if (resource === "reorder" && method === "POST")
      return json(
        await store.reorder(
          (await readJson(request)) as Parameters<typeof store.reorder>[0],
        ),
      );
    if (resource === "recycle" && method === "GET")
      return json(await store.recycleBin());
    if (resource === "redirects" && method === "GET")
      return json(await store.redirects());
    if (resource === "redirects" && method === "POST")
      return json(
        await store.setRedirect(
          (await readJson(request)) as Parameters<typeof store.setRedirect>[0],
        ),
      );
  }
  if (resource === "move" && path.length === 3 && method === "POST") {
    const input = z
      .object({ parentId: uuid })
      .strict()
      .parse(await readJson(request));
    return json(
      await store.move(
        kindSchema.parse(id),
        uuid.parse(action),
        input.parentId,
      ),
    );
  }
  if (
    resource === "recycle" &&
    path.length === 3 &&
    action === "purge" &&
    method === "POST"
  ) {
    const input = z
      .object({ confirmation: uuid })
      .strict()
      .parse(await readJson(request));
    return json(await store.purge(uuid.parse(id), input.confirmation));
  }
  if (resource === "entities" && path.length === 3) {
    const kind = kindSchema.parse(id);
    const entityId = uuid.parse(action);
    if (method === "PATCH")
      return json(
        await store.rename(
          kind,
          entityId,
          (await readJson(request)) as Parameters<typeof store.rename>[2],
        ),
      );
    if (method === "DELETE") return json(await store.recycle(kind, entityId));
  }
  if (resource === "pages" && path.length === 3) {
    uuid.parse(id);
    if (action === "draft" && method === "GET")
      return json(await store.draft(id));
    if (action === "draft" && method === "PUT")
      return json(
        await store.autosave(
          id,
          (await readJson(request)) as Parameters<typeof store.autosave>[1],
        ),
      );
    if (action === "publish" && method === "POST")
      return json(
        await store.publish(
          id,
          (await readJson(request)) as Parameters<typeof store.publish>[1],
        ),
      );
    if (action === "unpublish" && method === "POST") {
      publishSchema
        .omit({ expectedVersion: true })
        .parse(await readJson(request));
      return json(await store.unpublish(id));
    }
  }
  if (
    resource === "recycle" &&
    path.length === 3 &&
    action === "restore" &&
    method === "POST"
  )
    return json(await store.restore(uuid.parse(id)));
  if (resource === "redirects" && path.length === 2 && method === "DELETE")
    return json(await store.removeRedirect(uuid.parse(id)));
  throw new CmsError(404, "Endpoint not found.");
});
export const GET = handler;
async function mutate(request: NextRequest) {
  const response = await handler(request);
  const privateDraftSave =
    request.method === "PUT" &&
    /\/pages\/[^/]+\/draft$/.test(request.nextUrl.pathname);
  if (response.ok && !privateDraftSave) invalidatePublishedContent();
  return response;
}
export const POST = mutate;
export const PATCH = mutate;
export const PUT = mutate;
export const DELETE = mutate;
