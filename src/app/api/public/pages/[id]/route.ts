import { publishedContent } from "@/server/content/published-cache";
import { publicJson as json, withErrors } from "@/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = withErrors(async (request) => {
  const id = request.nextUrl.pathname.split("/").at(-1)!;
  const page = await publishedContent.pageById(id);
  return page ? json(page) : json({ error: "Page not found." }, 404);
});
