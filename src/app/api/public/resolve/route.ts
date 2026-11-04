import { getDb } from "@/server/db";
import { createPublicStore } from "@/server/content/public";
import { json, withErrors } from "@/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = withErrors(async (request) => {
  const result = await createPublicStore(getDb()).resolve(
    request.nextUrl.searchParams.get("path") ?? "",
  );
  return result ? json(result) : json({ error: "Content not found." }, 404);
});
