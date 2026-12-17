import { documentOutline } from "@/lib/document-outline";
import { RichDocument } from "@/components/reader/RichDocument";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db";
import { requireAdminPage } from "@/server/auth/page-guard";
import { createAdminStore } from "@/server/content/admin";
import { uuid } from "@/server/validation";
import { ArticleLayout } from "@/components/reader/ArticleLayout";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function Preview({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const principal = await requireAdminPage();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const store = createAdminStore(getDb(), principal);
  const page = await store.preview(id);
  const nodes = await store.hierarchy();
  const node = nodes.find((n) => n.id === id)!;
  const chapter = nodes.find((n) => n.id === node.parentId)!;
  const subject = nodes.find((n) => n.id === chapter.parentId)!;
  const note = {
    ...page,
    slug: node.slug,
    readingMinutes: Math.max(
      1,
      Math.ceil(JSON.stringify(page.document).split(/\s+/).length / 220),
    ),
  };
  const c = { ...chapter, pages: [note] };
  const s = { ...subject, shortTitle: subject.title, chapters: [c] };
  return (
    <ArticleLayout subject={s} chapter={c} page={note} preview toc={documentOutline(page.document)}>
      <RichDocument document={page.document} />
    </ArticleLayout>
  );
}
