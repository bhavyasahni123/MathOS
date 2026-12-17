import { publishedContent } from "@/server/content/published-cache";
import { publicJson as json, withErrors } from "@/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = withErrors(async () =>
  json(await publishedContent.library()),
);
