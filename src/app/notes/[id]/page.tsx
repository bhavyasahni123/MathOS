import { notFound, redirect } from "next/navigation";
import { publishedContent } from "@/server/content/published-cache";
import { uuid } from "@/server/validation";
export const dynamic = "force-dynamic";
export default async function StableNote({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const page = await publishedContent.pageById(id);
  if (!page) notFound();
  redirect(page.path);
}
