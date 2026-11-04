import { getDb } from "@/server/db";
import { createPublicStore } from "@/server/content/public";
import { json, withErrors } from "@/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = withErrors(async () =>
  json(await createPublicStore(getDb()).library()),
);
