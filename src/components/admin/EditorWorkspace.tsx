"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { BlockDocument } from "@/server/validation";
import { api, ApiError } from "./api";
import { useAdminData } from "./AdminFrame";
const BlockEditor = dynamic(() => import("./BlockEditor"), {
  ssr: false,
  loading: () => <p role="status">Loading editor…</p>,
});
export interface DraftInput {
  pageId: string;
  title: string;
  description: string;
  document: BlockDocument;
  version: number;
  updatedAt: string;
}
export function EditorWorkspace({ initial }: { initial: DraftInput }) {
  const { data, refresh } = useAdminData();
  const entry = data?.entries.find((e) => e.pageId === initial.pageId);
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [generation, setGeneration] = useState(0);
  const [status, setStatus] = useState("Saved");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [displayVersion, setDisplayVersion] = useState(initial.version);
  const [publishedGeneration, setPublishedGeneration] = useState(0);
  const latest = useRef({
    title: initial.title,
    description: initial.description,
    document: initial.document,
    generation: 0,
  });
  const saved = useRef(0);
  const version = useRef(initial.version);
  const inFlight = useRef<Promise<number> | null>(null);
  const blocked = useRef(false);
  const flush = useCallback(() => {
    if (inFlight.current) return inFlight.current;
    const task = (async () => {
      while (saved.current < latest.current.generation) {
        if (blocked.current)
          throw new Error("Resolve the version conflict before saving.");
        const snapshot = latest.current;
        setStatus("Saving");
        await api<{ version: number; updatedAt: string }>(
          `/pages/${initial.pageId}/draft`,
          "PUT",
          {
            title: snapshot.title,
            description: snapshot.description,
            document: snapshot.document,
            expectedVersion: version.current,
          },
        )
          .then((result) => {
            version.current = result.version;
            setDisplayVersion(result.version);
            saved.current = snapshot.generation;
            setStatus(
              saved.current === latest.current.generation ? "Saved" : "Unsaved",
            );
            setError("");
          })
          .catch((e) => {
            setStatus("Error");
            if (e instanceof ApiError && e.status === 409) {
              blocked.current = true;
              setConflict(true);
            }
            setError(e instanceof Error ? e.message : "Autosave failed.");
            throw e;
          });
      }
      return version.current;
    })().finally(() => {
      inFlight.current = null;
    });
    inFlight.current = task;
    return task;
  }, [initial.pageId]);
  function change(update: Partial<typeof latest.current>) {
    latest.current = {
      ...latest.current,
      ...update,
      generation: latest.current.generation + 1,
    };
    setGeneration(latest.current.generation);
    setStatus("Unsaved");
  }
  useEffect(() => {
    if (!generation || blocked.current) return;
    const timer = setTimeout(() => {
      void flush().catch(() => {});
    }, 900);
    return () => clearTimeout(timer);
  }, [generation, flush]);
  useEffect(() => {
    function unload(e: BeforeUnloadEvent) {
      if (saved.current < latest.current.generation) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    function click(e: MouseEvent) {
      const anchor = (e.target as Element).closest?.("a[href]");
      if (
        anchor &&
        !(anchor as HTMLAnchorElement).target &&
        saved.current < latest.current.generation &&
        !window.confirm("This draft has unsaved changes. Leave without saving?")
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
    };
  }, []);
  async function publish() {
    setBusy(true);
    try {
      const expectedVersion = await flush();
      await api(`/pages/${initial.pageId}/publish`, "POST", {
        expectedVersion,
      });
      await refresh();
      setPublishedGeneration(latest.current.generation);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publication failed.");
    } finally {
      setBusy(false);
    }
  }
  async function preview() {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      await flush();
      const url = `/admin/preview/${initial.pageId}`;
      if (tab) tab.location.href = url;
      else setError("Allow popups to open the private preview in another tab.");
    } catch {
      tab?.close();
    }
  }
  return (
    <div className="cms-editor-page">
      <div className="cms-editor-header">
        <div>
          <Link href="/admin/content" className="cms-link type-label">
            ← CONTENT LIBRARY
          </Link>
          <p className="type-small cms-muted">
            Private draft · version {displayVersion}
          </p>
        </div>
        <div className="cms-actions">
          <span
            className={`cms-save-state ${status === "Error" ? "is-error" : ""}`}
            role="status"
          >
            {status === "Saving" ? "Saving…" : status}
          </span>
          <button
            disabled={busy || conflict}
            onClick={() => void flush().catch(() => {})}
          >
            Save
          </button>
          <button disabled={busy || conflict} onClick={() => void preview()}>
            Private preview ↗
          </button>
          <button
            className="cms-primary"
            disabled={busy || conflict}
            onClick={() => void publish()}
          >
            {busy
              ? "Publishing…"
              : entry?.published
                ? "Publish updates"
                : "Publish page"}
          </button>
        </div>
      </div>
      {error && (
        <div className="cms-error" role="alert">
          {error}
          {conflict && (
            <button
              onClick={() => {
                if (
                  window.confirm(
                    "Discard local changes and reload the latest saved draft?",
                  )
                )
                  window.location.reload();
              }}
            >
              Reload latest draft
            </button>
          )}
        </div>
      )}
      {entry?.published && (
        <div className="cms-notice">
          {entry.unpublishedChanges || generation > publishedGeneration
            ? "This page has draft edits. The public version changes only after you publish updates."
            : "This page is published. Editing here creates private changes."}{" "}
          <a href={entry.path} target="_blank" rel="noopener noreferrer">
            View live ↗
          </a>
          <button
            disabled={busy}
            onClick={async () => {
              if (
                !window.confirm(
                  "Unpublish this page? The private draft and history will be kept.",
                )
              )
                return;
              try {
                await api(`/pages/${initial.pageId}/unpublish`, "POST", {});
                await refresh();
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Could not unpublish.",
                );
              }
            }}
          >
            Unpublish
          </button>
        </div>
      )}
      <div className="cms-document-meta">
        <label>
          Page title
          <input
            aria-label="Page title"
            required
            maxLength={200}
            value={title}
            disabled={busy}
            onChange={(e) => {
              setTitle(e.target.value);
              change({ title: e.target.value });
            }}
          />
        </label>
        <label>
          Description
          <textarea
            aria-label="Page description"
            maxLength={2000}
            value={description}
            disabled={busy}
            onChange={(e) => {
              setDescription(e.target.value);
              change({ description: e.target.value });
            }}
          />
        </label>
      </div>
      <BlockEditor
        initial={initial.document}
        onChange={(document) => change({ document })}
        editable={!busy && !conflict}
      />
    </div>
  );
}
