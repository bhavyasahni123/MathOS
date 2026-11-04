import type { Subject } from "@/types/content";
type PublicPage = {
  id: string;
  slug: string;
  title: string;
  description: string;
  readingMinutes?: number;
};
type PublicChapter = {
  id: string;
  slug: string;
  title: string;
  description: string;
  pages: PublicPage[];
};
type PublicSubject = {
  id: string;
  slug: string;
  title: string;
  description: string;
  chapters: PublicChapter[];
};
export function publicSubjects(tree: PublicSubject[]): Subject[] {
  return tree.map((subject) => ({
    ...subject,
    shortTitle: subject.title,
    chapters: subject.chapters.map((chapter) => ({
      ...chapter,
      pages: chapter.pages.map((page) => ({
        ...page,
        readingMinutes: page.readingMinutes ?? 1,
      })),
    })),
  }));
}
