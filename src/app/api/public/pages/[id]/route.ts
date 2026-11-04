import { getDb } from "@/server/db";
import { createPublicStore } from "@/server/content/public";
import { json, withErrors } from "@/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = withErrors(async (request) => {
  const id = request.nextUrl.pathname.split("/").at(-1)!;
  const page = await createPublicStore(getDb()).pageById(id);
  return page ? json(page) : json({ error: "Page not found." }, 404);
});
