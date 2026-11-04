import type { Subject } from "@/types/content";
const definitions = [
  [
    "mathematics",
    "Mathematics",
    "Mathematics",
    "The language of patterns, structures, and rigorous thought.",
    "Linear algebra",
    "Vectors and spaces",
    "Understanding vectors",
  ],
  [
    "programming",
    "Programming & Systems",
    "Programming",
    "From first principles to the systems we build upon.",
    "Computer science foundations",
    "Algorithms",
    "Thinking in algorithms",
  ],
  [
    "electronics",
    "Electronics & Hardware",
    "Electronics",
    "Understand the physical systems behind the digital world.",
    "Circuit fundamentals",
    "DC circuits",
    "Voltage, current, and resistance",
  ],
  [
    "ai",
    "AI & Machine Learning",
    "AI & ML",
    "Explore the mathematics and mechanisms of intelligent systems.",
    "Machine learning foundations",
    "Learning from data",
    "A first look at gradient descent",
  ],
];
export const subjects: Subject[] = definitions.map(
  ([slug, title, shortTitle, description, chapter, , note], i) => ({
    id: `subject-${i + 1}`,
    slug,
    title,
    shortTitle,
    description,
    chapters: [
      {
        id: `${slug}-chapter1`,
        slug: "foundations",
        title: chapter,
        description: "Core ideas and first principles.",
        pages: [
          {
            id: `${slug}-note1`,
            slug: "introduction",
            title: note,
            description:
              "An illustrative technical note demonstrating the MATH/OS reading experience.",
            readingMinutes: 4,
          },
          {
            id: `${slug}-note2`,
            slug: "worked-example",
            title: "A worked example",
            description:
              "Put the first principles into practice with a small, concrete example.",
            readingMinutes: 3,
          },
        ],
      },
    ],
  }),
);
export function resolvePath(path: string[]) {
  const subject = subjects.find((s) => s.slug === path[0]);
  const chapter = subject?.chapters.find((c) => c.slug === path[1]);
  const page = chapter?.pages.find((p) => p.slug === path[2]);
  return { subject, chapter, page };
}
