"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
type Entry = {
  id: string;
  title: string;
  path: string;
  description: string;
  category: string;
};
export function SearchPanel({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [status, setStatus] = useState("Loading published notes...");
  useEffect(() => {
    dialog.current?.showModal();
    const controller = new AbortController();
    void fetch("/api/public/library", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(
        (
          subjects: {
            title: string;
            chapters: {
              pages: {
                id: string;
                title: string;
                path: string;
                description: string;
              }[];
            }[];
          }[],
        ) => {
          setEntries(
            subjects.flatMap((subject) =>
              subject.chapters.flatMap((chapter) =>
                chapter.pages.map((page) => ({
                  ...page,
                  category: subject.title,
                })),
              ),
            ),
          );
          setStatus("");
        },
      )
      .catch(() => {
        if (!controller.signal.aborted)
          setStatus(
            "Search is unavailable. Please check the library configuration or try again later.",
          );
      });
    return () => controller.abort();
  }, []);
  const results = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return entries
      .filter((entry) =>
        terms.every((term) =>
          `${entry.title} ${entry.description} ${entry.category}`
            .toLowerCase()
            .includes(term),
        ),
      )
      .slice(0, 12);
  }, [entries, query]);
  return (
    <dialog
      ref={dialog}
      className="search-dialog"
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      aria-label="Search published notes"
    >
      <div className="search-field">
        <Search size={18} />
        <input
          autoFocus
          aria-label="Search notes"
          placeholder="Search published notes..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="button" aria-label="Close search" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div className="search-results">
        {status ? (
          <p role="status">{status}</p>
        ) : results.length ? (
          results.map((entry) => (
            <Link key={entry.id} href={entry.path} onClick={close}>
              <small>{entry.category}</small>
              <strong>{entry.title}</strong>
              <span>{entry.description}</span>
            </Link>
          ))
        ) : (
          <p role="status">
            {entries.length
              ? "No matching notes."
              : "No notes have been published yet."}
          </p>
        )}
      </div>
      <footer>
        Published titles and descriptions only <kbd>Esc</kbd> to close
      </footer>
    </dialog>
  );
}
