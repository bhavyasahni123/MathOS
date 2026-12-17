"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Menu,
  Printer,
  Sun,
  Moon,
  ChevronDown,
} from "lucide-react";
import type { Subject, Chapter, NotePage } from "@/types/content";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { useLibrary } from "@/components/layout/SiteShell";
export function ArticleLayout({
  subject,
  chapter,
  page,
  children,
  publishedAt,
  preview = false,
  toc = [],
}: {
  subject: Subject;
  chapter: Chapter;
  page: NotePage;
  children: ReactNode;
  publishedAt?: string | null;
  preview?: boolean;
  toc?: { id: string; title: string; level: number }[];
}) {
  const [dark, setDark] = useState(true);
  const openLibrary = useLibrary();
  const base = `/library/${subject.slug}/${chapter.slug}`;
  const index = chapter.pages.findIndex((p) => p.id === page.id);
  return (
    <main id="main" className="reader" data-theme={dark ? "dark" : "light"}>
      <div className="reader-toolbar">
        <button
          type="button"
          className="directory-trigger"
          onClick={openLibrary}
        >
          <Menu size={14} />
          Directory
        </button>
        <div className="reader-tools">
          <details className="toc-dropdown">
            <summary>
              On This Page <ChevronDown size={13} />
            </summary>
            <nav aria-label="On this page">
              {toc.length ? (
                toc.map((entry) => (
                  <a
                    key={entry.id}
                    href={`#${entry.id}`}
                    data-level={entry.level}
                    onClick={(event) => {
                      event.currentTarget
                        .closest("details")
                        ?.removeAttribute("open");
                    }}
                  >
                    {entry.title}
                  </a>
                ))
              ) : (
                <span>No section headings in this note.</span>
              )}
            </nav>
          </details>
          <button
            className="icon-button"
            onClick={() => setDark(!dark)}
            aria-label={
              dark ? "Use light reading theme" : "Use dark reading theme"
            }
          >
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            className="icon-button"
            onClick={() => window.print()}
            aria-label="Print or save as PDF"
          >
            <Printer size={16} />
          </button>
        </div>
      </div>
      <article className="article">
        <Breadcrumbs
          items={[
            { title: subject.shortTitle, href: `/library/${subject.slug}` },
            { title: chapter.title, href: base },
            { title: page.title },
          ]}
        />
        <h1 className="type-page-title">{page.title}</h1>
        <p className="type-subtitle">{page.description}</p>
        <div className="article-metadata">
          <span>
            {preview ? "Private draft" : "Monograph"}{" "}
            {String(index + 1).padStart(2, "0")}
          </span>
          <span>{page.readingMinutes} min read</span>
          {publishedAt && (
            <time dateTime={publishedAt}>
              {new Date(publishedAt).toLocaleDateString("en-GB", {
                timeZone: "UTC",
              })}
            </time>
          )}
        </div>
        {preview && (
          <div className="demo-notice">
            Private preview. This draft is visible only to the administrator.
          </div>
        )}
        {children}
        <nav
          aria-label="Previous and next notes"
          className="article-navigation type-button"
        >
          <Link
            href={index > 0 ? `${base}/${chapter.pages[index - 1].slug}` : base}
          >
            <ArrowLeft size={16} />
            {index > 0 ? "Previous note" : "Chapter index"}
          </Link>
          <Link
            href={
              index < chapter.pages.length - 1
                ? `${base}/${chapter.pages[index + 1].slug}`
                : "/library"
            }
          >
            {index < chapter.pages.length - 1 ? "Next note" : "Back to archive"}
            <ArrowRight size={16} />
          </Link>
        </nav>
      </article>
    </main>
  );
}
