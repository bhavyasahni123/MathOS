import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { subjects } from "@/data/library";
import { publishedContent } from "@/server/content/published-cache";
import { OrbitCanvas } from "@/components/reader/OrbitCanvas";
import { SearchTrigger } from "@/components/layout/SiteShell";
export const revalidate = 300;
export default async function Home() {
  const { library, available } = await publishedContent
    .library()
    .then((library) => ({ library, available: true }))
    .catch(() => ({ library: [], available: false }));
  const notes = library.flatMap((subject) =>
    subject.chapters.flatMap((chapter) =>
      chapter.pages.map((page) => ({ ...page, category: subject.title })),
    ),
  );
  const featured = await Promise.all(
    notes.slice(0, 2).map(async (note) => ({
      ...note,
      minutes: (await publishedContent.pageById(note.id))?.readingMinutes,
    })),
  );
  return (
    <main id="main" className="monograph-home">
      <section className="monograph-hero">
        <div className="monograph-hero-copy">
          <span className="technical-eyebrow">
            TECHNICAL LIBRARY &amp; SYSTEMS REPOSITORY
          </span>
          <h1>
            The Mathematics of Systems.
            <br />
            The Architecture of Computing.
          </h1>
          <p>
            An independent library of mathematics, programming, hardware, and
            intelligent systems. Technical explanations, derivations, and
            interactive notes, connected by first principles.
          </p>
          <div className="hero-actions">
            <Link href="/library" className="warm-button">
              Start Reading <ArrowRight size={16} />
            </Link>
            <SearchTrigger compact />
          </div>
          <div className="hero-facts">
            <span>
              {available
                ? `${notes.length} published ${notes.length === 1 ? "note" : "notes"}`
                : "Library configuration unavailable"}
            </span>
            <span>Server-rendered articles</span>
            <span>KaTeX &amp; Next.js</span>
          </div>
        </div>
        <div id="interactive">
          <OrbitCanvas />
        </div>
      </section>
      <section className="featured-monographs" aria-labelledby="featured-title">
        <div className="section-caption">
          <h2 id="featured-title">Featured monographs</h2>
          <Link href="/library">
            Browse the archive <ArrowRight size={14} />
          </Link>
        </div>
        <div className="featured-grid">
          {featured.length ? (
            featured.map((note, index) => (
              <Link className="monograph-card" key={note.id} href={note.path}>
                <div>
                  <span className="technical-eyebrow">{note.category}</span>
                  <h3>{note.title}</h3>
                  <p>{note.description}</p>
                  <small>
                    {note.minutes
                      ? `${note.minutes} min read`
                      : "Published note"}{" "}
                    <span>Read monograph &rarr;</span>
                  </small>
                </div>
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <path d="M15 80H90M30 92V15M10 70L65 20L90 55L35 90Z" />
                  <path
                    d={
                      index
                        ? "M15 70Q50 5 85 60M20 80L75 25"
                        : "M35 30H75V70H35ZM20 45H60V85H20ZM35 30L20 45M75 70L60 85"
                    }
                  />
                  <circle cx="65" cy="35" r="3" />
                </svg>
              </Link>
            ))
          ) : (
            <div className="publication-empty">
              <h3>
                {available
                  ? "The library starts with the first note."
                  : "Connect the library to load published notes."}
              </h3>
              <p>
                {available
                  ? "Published monographs will appear here. Drafts stay private."
                  : "The interface is available. Published content needs the configured database."}
              </p>
              <Link href="/library">Open the archive &rarr;</Link>
            </div>
          )}
        </div>
      </section>
      <section
        id="disciplines"
        className="discipline-strip"
        aria-label="Areas of study"
      >
        {subjects.map((subject, index) => (
          <div className="home-subject-card" key={subject.id}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <h2>{subject.shortTitle}</h2>
            <small>{subject.description}</small>
          </div>
        ))}
      </section>
    </main>
  );
}
