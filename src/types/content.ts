export interface NotePage {
  id: string;
  slug: string;
  title: string;
  description: string;
  readingMinutes: number;
}
export interface Chapter {
  id: string;
  slug: string;
  title: string;
  description: string;
  pages: NotePage[];
}
export interface Subject {
  id: string;
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  chapters: Chapter[];
}
