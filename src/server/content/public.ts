import "server-only";
import { and, eq, isNull, asc, sql } from "drizzle-orm";
import type { BlockDocument } from "../validation";
import { invariant } from "../errors";
import type { Database } from "../db";
import {
  subjects,
  chapters,
  pages,
  publishedSnapshots,
  urlRedirects,
} from "../db/schema";
import { pathSchema, uuid } from "../validation";

// This projection is the ONLY source for public content. It never joins drafts.
export async function publishedRows(
  db: Database,
  options: { pageId?: string; metadataOnly?: boolean } = {},
) {
  return db
    .select({
      id: pages.id,
      slug: pages.slug,
      position: pages.position,
      snapshotId: publishedSnapshots.id,
      revision: publishedSnapshots.revision,
      title: publishedSnapshots.title,
      description: publishedSnapshots.description,
      document: options.metadataOnly
        ? sql<BlockDocument | null>`null`
        : publishedSnapshots.document,
      publishedAt: publishedSnapshots.publishedAt,
      subjectId: subjects.id,
      subjectSlug: subjects.slug,
      subjectTitle: subjects.title,
      subjectDescription: subjects.description,
      subjectPosition: subjects.position,
      chapterId: chapters.id,
      chapterSlug: chapters.slug,
      chapterTitle: chapters.title,
      chapterDescription: chapters.description,
      chapterPosition: chapters.position,
    })
    .from(pages)
    .innerJoin(chapters, eq(pages.chapterId, chapters.id))
    .innerJoin(subjects, eq(chapters.subjectId, subjects.id))
    .innerJoin(
      publishedSnapshots,
      and(
        eq(publishedSnapshots.pageId, pages.id),
        eq(publishedSnapshots.isCurrent, true),
      ),
    )
    .where(
      and(
        isNull(pages.deletedAt),
        isNull(chapters.deletedAt),
        isNull(subjects.deletedAt),
        options.pageId ? eq(pages.id, options.pageId) : undefined,
      ),
    )
    .orderBy(
      asc(subjects.position),
      asc(subjects.id),
      asc(chapters.position),
      asc(chapters.id),
      asc(pages.position),
      asc(pages.id),
    );
}
type PublishedRow = Awaited<ReturnType<typeof publishedRows>>[number];
export function canonicalPath(row: PublishedRow) {
  return `/library/${row.subjectSlug}/${row.chapterSlug}/${row.slug}`;
}
function pageDto(row: PublishedRow) {
  invariant(row.document, 503, "Published document unavailable.");
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    position: row.position,
    path: canonicalPath(row),
    snapshotId: row.snapshotId,
    revision: row.revision,
    publishedAt: row.publishedAt,
    document: row.document,
    readingMinutes: Math.max(
      1,
      Math.ceil(JSON.stringify(row.document).split(/\s+/).length / 220),
    ),
  };
}
export function createPublicStore(
  db: Database,
  loadDirectory = () => publishedRows(db, { metadataOnly: true }),
) {
  // One store belongs to one request. Share metadata only inside that request;
  // never retain publication state across requests or cache private drafts.
  let metadata: ReturnType<typeof publishedRows> | undefined;
  const directory = () => {
    if (!metadata)
      metadata = loadDirectory().catch((error) => {
        metadata = undefined;
        throw error;
      });
    return metadata;
  };
  return {
    async pageById(id: string) {
      uuid.parse(id);
      const row = (await publishedRows(db, { pageId: id }))[0];
      return row ? pageDto(row) : null;
    },
    async library() {
      type TreeSubject = {
        id: string;
        slug: string;
        title: string;
        description: string;
        position: number;
        chapters: {
          id: string;
          slug: string;
          title: string;
          description: string;
          position: number;
          pages: Omit<
            ReturnType<typeof pageDto>,
            "document" | "readingMinutes"
          >[];
        }[];
      };
      const tree: TreeSubject[] = [];
      for (const row of await directory()) {
        let subject = tree.find((s) => s.id === row.subjectId);
        if (!subject) {
          subject = {
            id: row.subjectId,
            slug: row.subjectSlug,
            title: row.subjectTitle,
            description: row.subjectDescription,
            position: row.subjectPosition,
            chapters: [],
          };
          tree.push(subject);
        }
        let chapter = subject.chapters.find((c) => c.id === row.chapterId);
        if (!chapter) {
          chapter = {
            id: row.chapterId,
            slug: row.chapterSlug,
            title: row.chapterTitle,
            description: row.chapterDescription,
            position: row.chapterPosition,
            pages: [],
          };
          subject.chapters.push(chapter);
        }
        const summary = {
          id: row.id,
          slug: row.slug,
          title: row.title,
          description: row.description,
          position: row.position,
          path: canonicalPath(row),
          snapshotId: row.snapshotId,
          revision: row.revision,
          publishedAt: row.publishedAt,
        };
        chapter.pages.push(summary);
      }
      return tree;
    },
    async resolve(path: string) {
      pathSchema.parse(path);
      const rows = await directory();
      const direct = rows.find((row) => canonicalPath(row) === path);
      if (direct) {
        const [full] = await publishedRows(db, { pageId: direct.id });
        return full ? { type: "page" as const, page: pageDto(full) } : null;
      }
      if (rows.some((row) => canonicalPath(row).startsWith(`${path}/`)))
        return { type: "index" as const, path };
      const visited = new Set<string>();
      let destination = path;
      for (let i = 0; i < 16; i++) {
        if (visited.has(destination)) return null;
        visited.add(destination);
        const [redirect] = await db
          .select({ toPath: urlRedirects.toPath })
          .from(urlRedirects)
          .where(eq(urlRedirects.fromPath, destination));
        if (!redirect) return null;
        destination = redirect.toPath;
        if (
          rows.some(
            (row) =>
              canonicalPath(row) === destination ||
              canonicalPath(row).startsWith(`${destination}/`),
          )
        )
          return {
            type: "redirect" as const,
            status: 308 as const,
            path: destination,
          };
      }
      return null;
    },
  };
}
