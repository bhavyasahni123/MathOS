"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ChevronRight, X } from "lucide-react";
import type { Subject } from "@/types/content";
import { publicSubjects } from "@/lib/public-library";
export function DrawerNavigationItem({
  title,
  index,
  onClick,
}: {
  title: string;
  index: number;
  onClick: () => void;
}) {
  return (
    <button className="drawer-row" onClick={onClick}>
      <span className="type-label">{String(index + 1).padStart(2, "0")}</span>
      <span className="type-list-title">{title}</span>
      <ChevronRight size={17} />
    </button>
  );
}
export function LibraryDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [path, setPath] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const panel = useRef<HTMLElement>(null);
  const hasDirectory = useRef(false);
  const subject = subjects.find((s) => s.slug === path[0]);
  const chapter = subject?.chapters.find((c) => c.slug === path[1]);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        setLoading(!hasDirectory.current);
        setError("");
      }
    });
    fetch("/api/public/library", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((tree) => {
        if (controller.signal.aborted) return;
        hasDirectory.current = true;
        const next = publicSubjects(tree);
        setSubjects(next);
        setPath((current) => {
          const selectedSubject = next.find(
            (subject) => subject.slug === current[0],
          );
          if (!selectedSubject) return [];
          const selectedChapter = selectedSubject.chapters.find(
            (chapter) => chapter.slug === current[1],
          );
          return selectedChapter ? current.slice(0, 2) : current.slice(0, 1);
        });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("The archive is temporarily unavailable.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open]);
  const items = chapter?.pages ?? subject?.chapters ?? subjects;
  useEffect(() => {
    if (!open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => panel.current?.focus());
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const nodes =
          panel.current?.querySelectorAll<HTMLElement>("button,a[href]");
        if (!nodes?.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === panel.current ||
            !panel.current?.contains(document.activeElement))
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = overflow;
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", key);
    };
  }, [open, onClose]);
  useEffect(() => {
    if (open) panel.current?.focus();
  }, [path, open]);
  return (
    <div
      className={`drawer-layer ${open ? "is-open" : ""}`}
      aria-hidden={!open}
      inert={!open}
    >
      <div className="drawer-overlay" onClick={onClose} />
      <aside
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className="library-drawer grid-surface light-grid"
      >
        <div className="drawer-top type-label">
          <span>MATH/OS / DIRECTORY</span>
          <button
            className="icon-button"
            aria-label="Close library"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <div className="drawer-content">
          <span className="type-label">[ EXPLORE THE SYSTEM ]</span>
          <h2 id="drawer-title" className="type-subheading">
            THE ARCHIVE.
          </h2>
          <p className="type-small">
            Follow your curiosity. Build your understanding.
          </p>
          <div className="drawer-context type-breadcrumb">
            LIBRARY{subject && ` / ${subject.shortTitle}`}
            {chapter && ` / ${chapter.title}`}
          </div>
          {path.length > 0 && (
            <button
              className="back-button type-label"
              onClick={() => setPath(path.slice(0, -1))}
            >
              <ArrowLeft size={15} /> BACK
            </button>
          )}
          <div>
            {loading && (
              <p className="type-small" role="status">
                Loading archive…
              </p>
            )}
            {error && (
              <p className="type-small" role="status">
                {error}
              </p>
            )}
            {!loading && !error && items.length === 0 && (
              <p className="type-small">No published notes yet.</p>
            )}
            {items.map((item, index) =>
              chapter ? (
                <Link
                  key={item.id}
                  className="drawer-row"
                  href={`/library/${[...path, item.slug].join("/")}`}
                  onClick={onClose}
                >
                  <span className="type-label">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="type-list-title">{item.title}</span>
                  <ArrowUpRight size={16} />
                </Link>
              ) : (
                <DrawerNavigationItem
                  key={item.id}
                  title={item.title}
                  index={index}
                  onClick={() => setPath([...path, item.slug])}
                />
              ),
            )}
          </div>
          {path.length > 0 && (
            <Link
              href={`/library/${path.join("/")}`}
              onClick={onClose}
              className="drawer-index type-button"
            >
              VIEW {chapter ? "CHAPTER" : "SUBJECT"} INDEX{" "}
              <ArrowUpRight size={17} />
            </Link>
          )}
        </div>
        <div className="drawer-bottom type-label">
          <span className="online-dot" /> OPEN TO READ
        </div>
      </aside>
    </div>
  );
}
