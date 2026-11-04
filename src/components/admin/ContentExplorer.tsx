"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Folder,
  FileText,
  Plus,
  ArrowUp,
  ArrowDown,
  Pencil,
  Move,
  Trash2,
} from "lucide-react";
import { useAdminData } from "./AdminFrame";
import { api } from "./api";
import { NodeDialog, type NodeAction, type AdminNode } from "./NodeDialog";
export function ContentExplorer() {
  const { data, refresh } = useAdminData();
  const [action, setAction] = useState<NodeAction | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const nodes = data?.nodes.filter((n) => !n.deletedAt) ?? [];
  async function mutate(fn: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Operation failed.");
    } finally {
      setBusy(false);
    }
  }
  function reorder(node: AdminNode, delta: number) {
    const siblings = nodes
      .filter((n) => n.kind === node.kind && n.parentId === node.parentId)
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
    const index = siblings.findIndex((n) => n.id === node.id);
    const next = index + delta;
    if (next < 0 || next >= siblings.length) return;
    [siblings[index], siblings[next]] = [siblings[next], siblings[index]];
    void mutate(() =>
      api("/reorder", "POST", {
        kind: node.kind,
        ...(node.parentId ? { parentId: node.parentId } : {}),
        ids: siblings.map((n) => n.id),
      }),
    );
  }
  function row(node: AdminNode) {
    const entry = data?.entries.find((e) => e.pageId === node.id);
    const children = nodes
      .filter((n) => n.parentId === node.id)
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
    const content = (
      <div className="cms-tree-row">
        <span className="cms-node-name">
          {node.kind === "page" ? <FileText size={17} /> : <Folder size={17} />}
          {node.kind === "page" ? (
            <Link href={`/admin/editor/${node.id}`}>
              {entry?.title ?? node.title}
            </Link>
          ) : (
            node.title
          )}
        </span>
        {entry && (
          <span
            className={`cms-badge ${entry.published ? "is-published" : ""}`}
          >
            {entry.published
              ? entry.unpublishedChanges
                ? "Updates pending"
                : "Published"
              : "Draft"}
          </span>
        )}
        <div className="cms-row-actions" onClick={(e) => e.preventDefault()}>
          {node.kind !== "page" && (
            <button
              aria-label={`Create inside ${node.title}`}
              onClick={() =>
                setAction({
                  kind: node.kind === "subject" ? "chapter" : "page",
                  parentId: node.id,
                })
              }
            >
              <Plus size={15} />
            </button>
          )}
          <button
            aria-label={`Rename ${node.title}`}
            onClick={() =>
              setAction({ kind: node.kind, id: node.id, mode: "rename" })
            }
          >
            <Pencil size={14} />
          </button>
          {node.kind !== "subject" && (
            <button
              aria-label={`Move ${node.title}`}
              onClick={() =>
                setAction({ kind: node.kind, id: node.id, mode: "move" })
              }
            >
              <Move size={14} />
            </button>
          )}
          <button
            aria-label={`Move ${node.title} up`}
            disabled={busy}
            onClick={() => reorder(node, -1)}
          >
            <ArrowUp size={14} />
          </button>
          <button
            aria-label={`Move ${node.title} down`}
            disabled={busy}
            onClick={() => reorder(node, 1)}
          >
            <ArrowDown size={14} />
          </button>
          <button
            aria-label={`Delete ${node.title}`}
            disabled={busy}
            onClick={() => {
              if (
                window.confirm(
                  `Move “${node.title}” and its descendants to the recycle bin?`,
                )
              )
                void mutate(() =>
                  api(`/entities/${node.kind}/${node.id}`, "DELETE"),
                );
            }}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    );
    return node.kind === "page" ? (
      <div className="cms-tree-leaf" key={node.id}>
        {content}
      </div>
    ) : (
      <details key={node.id} open>
        <summary>{content}</summary>
        <div className="cms-tree-children">
          {children.length ? (
            children.map(row)
          ) : (
            <p className="cms-empty type-small">
              Empty {node.kind}. Use + to add content.
            </p>
          )}
        </div>
      </details>
    );
  }
  return (
    <section className="cms-panel">
      <div className="cms-heading">
        <h2 className="type-subheading">Content explorer</h2>
        <button
          className="cms-primary"
          onClick={() => setAction({ kind: "subject" })}
        >
          + Create subject
        </button>
      </div>
      {error && (
        <p role="alert" className="cms-error">
          {error}
        </p>
      )}
      <div className="cms-tree">
        {nodes
          .filter((n) => n.kind === "subject")
          .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
          .map(row)}
        {!nodes.length && (
          <p className="cms-empty">
            Create a subject to begin building the archive.
          </p>
        )}
      </div>
      {action && <NodeDialog action={action} close={() => setAction(null)} />}
    </section>
  );
}
