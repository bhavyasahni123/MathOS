"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  Sun,
  Moon,
} from "lucide-react";
import type { Subject, Chapter, NotePage } from "@/types/content";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { NoteContent } from "./NoteContent";
import { RichDocument } from "./RichDocument";
import type { BlockDocument } from "@/server/validation";
export function ArticleLayout({
  subject,
  chapter,
  page,
  document,
  publishedAt,
  preview = false,
}: {
  subject: Subject;
  chapter: Chapter;
  page: NotePage;
  document?: BlockDocument;
  publishedAt?: string | null;
  preview?: boolean;
}) {
  const [sidebar, setSidebar] = useState(true);
  const [dark, setDark] = useState(false);
  const base = `/library/${subject.slug}/${chapter.slug}`;
  const index = chapter.pages.findIndex((p) => p.id === page.id);
  return (
    <main id="main" className="reader" data-theme={dark ? "dark" : "light"}>
      <div className="reader-toolbar">
        <div>
          <button
            className="icon-button"
            aria-label={
              sidebar ? "Collapse note navigation" : "Expand note navigation"
            }
            aria-expanded={sidebar}
            aria-controls="reader-navigation"
            onClick={() => setSidebar(!sidebar)}
          >
            {sidebar ? (
              <PanelLeftClose size={18} />
            ) : (
              <PanelLeftOpen size={18} />
            )}
          </button>
          <span className="type-label">
            {preview
              ? "PRIVATE PREVIEW"
              : document
                ? "READING ROOM"
                : "READING ROOM / DEMO"}
          </span>
        </div>
        <span className="type-label">{page.readingMinutes} MIN READ</span>
        <div>
          <button
            className="icon-button"
            onClick={() => setDark(!dark)}
            aria-label={
              dark ? "Use light reading theme" : "Use dark reading theme"
            }
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            className="icon-button"
            onClick={() => window.print()}
            aria-label="Print or save as PDF"
          >
            <Printer size={18} />
          </button>
        </div>
      </div>
      <div className="reader-body">
        {sidebar && (
          <aside id="reader-navigation" className="reader-sidebar">
            <nav aria-label="Note hierarchy">
              <Link
                href={`/library/${subject.slug}`}
                className="type-list-title"
              >
                {subject.shortTitle}
              </Link>
              {subject.chapters.map((c) => (
                <details key={c.id} open={c.id === chapter.id}>
                  <summary className="type-small">{c.title}</summary>
                  {c.pages.map((p) => (
                    <Link
                      key={p.id}
                      className="type-small"
                      aria-current={p.id === page.id ? "page" : undefined}
                      href={`/library/${subject.slug}/${c.slug}/${p.slug}`}
                    >
                      {p.title}
                    </Link>
                  ))}
                </details>
              ))}
            </nav>
          </aside>
        )}
        <article className="article">
          <Breadcrumbs
            items={[
              { title: subject.shortTitle, href: `/library/${subject.slug}` },
              {
                title: chapter.title,
                href: `/library/${subject.slug}/${chapter.slug}`,
              },
              { title: page.title },
            ]}
          />
          <span className="type-label">
            [ TECHNICAL NOTE / {String(index + 1).padStart(3, "0")} ]
          </span>
          <h1 className="type-page-title">{page.title}</h1>
          <p className="type-subtitle">{page.description}</p>
          {publishedAt && (
            <p className="type-label">
              PUBLISHED{" "}
              {new Date(publishedAt).toLocaleDateString("en-GB", {
                timeZone: "UTC",
              })}
            </p>
          )}
          {preview && (
            <div className="demo-notice">
              PRIVATE DRAFT PREVIEW — Visible only to the administrator. Not
              published.
            </div>
          )}
          {!document && (
            <div className="demo-notice">
              ILLUSTRATIVE NOTE — Sample content for the frontend demonstration.
              This is not a published archive entry.
            </div>
          )}
          {document ? (
            <RichDocument document={document} />
          ) : (
            <NoteContent
              subject={subject.slug}
              worked={page.slug === "worked-example"}
            />
          )}
          <nav
            aria-label="Previous and next notes"
            className="article-navigation type-button"
          >
            {index > 0 ? (
              <Link href={`${base}/${chapter.pages[index - 1].slug}`}>
                <ArrowLeft size={17} /> PREVIOUS NOTE
              </Link>
            ) : (
              <Link href={base}>
                <ArrowLeft size={17} /> CHAPTER INDEX
              </Link>
            )}
            {index < chapter.pages.length - 1 ? (
              <Link href={`${base}/${chapter.pages[index + 1].slug}`}>
                NEXT NOTE <ArrowRight size={17} />
              </Link>
            ) : (
              <Link href="/library">
                BACK TO ARCHIVE <ArrowRight size={17} />
              </Link>
            )}
          </nav>
        </article>
      </div>
    </main>
  );
}
