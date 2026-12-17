import { publishedContent } from "@/server/content/published-cache";
import { publicJson as json, withErrors } from "@/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = withErrors(async (request) => {
  const result = await publishedContent.resolve(
    request.nextUrl.searchParams.get("path") ?? "",
  );
  return result ? json(result) : json({ error: "Content not found." }, 404);
});
