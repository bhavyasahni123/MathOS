import { documentOutline } from "@/lib/document-outline";
import { RichDocument } from "@/components/reader/RichDocument";
import { notFound, permanentRedirect } from "next/navigation";
import { publishedContent } from "@/server/content/published-cache";
import { publicSubjects } from "@/lib/public-library";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { SubjectIndex } from "@/components/library/SubjectIndex";
import { ArticleLayout } from "@/components/reader/ArticleLayout";
export const dynamic = "force-dynamic";
export default async function LibraryPath({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  if (path.length > 4) notFound();
  const store = publishedContent;
  const url = `/library/${path.join("/")}`;
  const resolved = await store.resolve(url);
  if (!resolved) notFound();
  if (resolved.type === "redirect") permanentRedirect(resolved.path);
  const subjects = publicSubjects(await store.library());
  const subject = subjects.find((s) => s.slug === path[0]);
  const chapter = subject?.chapters.find((c) => c.slug === path[1]);
  if (!subject) notFound();
  if (resolved.type === "page") {
    const page = chapter?.pages.find((p) => p.id === resolved.page.id);
    if (!chapter || !page) notFound();
    return (
      <ArticleLayout
        toc={documentOutline(resolved.page.document)}
        subject={subject}
        chapter={chapter}
        page={{ ...page, readingMinutes: resolved.page.readingMinutes }}
        publishedAt={new Date(resolved.page.publishedAt).toISOString()}
      >
        <RichDocument document={resolved.page.document} />
      </ArticleLayout>
    );
  }
  const current = chapter ?? subject;
  const items = chapter?.pages ?? subject.chapters;
  const chain = [subject, chapter].filter(Boolean);
  return (
    <main id="main" className="index-page light-grid grid-surface">
      <Breadcrumbs
        items={[
          { title: "Library", href: "/library" },
          ...chain.map((item, i) => ({
            title: item!.title,
            href:
              i < chain.length - 1
                ? `/library/${path.slice(0, i + 1).join("/")}`
                : undefined,
          })),
        ]}
      />
      <div className="index-heading">
        <span className="type-label">[ PUBLISHED ARCHIVE ]</span>
        <h1 className="type-page-title">{current.title}</h1>
        <p className="type-subtitle">{current.description}</p>
      </div>
      <SubjectIndex
        items={items.map((item) => ({ ...item, href: `${url}/${item.slug}` }))}
      />
    </main>
  );
}
