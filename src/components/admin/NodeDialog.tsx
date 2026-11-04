"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";
import { useAdminData, type DashboardData } from "./AdminFrame";
import type { EntityKind } from "@/server/validation";
export type NodeAction = {
  kind: EntityKind;
  id?: string;
  parentId?: string;
  mode?: "create" | "rename" | "move";
};
export function NodeDialog({
  action,
  close,
}: {
  action: NodeAction;
  close: () => void;
}) {
  const { data, refresh } = useAdminData();
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const node = data?.nodes.find((n) => n.id === action.id);
  const mode = action.mode ?? "create";
  const draftEntry = data?.entries.find((e) => e.pageId === node?.id);
  const [title, setTitle] = useState(draftEntry?.title ?? node?.title ?? "");
  const [slug, setSlug] = useState(node?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!node);
  const [description, setDescription] = useState(
    draftEntry?.description ?? node?.description ?? "",
  );
  const parentKind = action.kind === "chapter" ? "subject" : "chapter";
  const parents =
    data?.nodes.filter((n) => n.kind === parentKind && !n.deletedAt) ?? [];
  const [parentId, setParentId] = useState(
    action.parentId ?? node?.parentId ?? parents[0]?.id ?? "",
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      let result: { id: string };
      if (mode === "move")
        result = await api(`/move/${action.kind}/${action.id}`, "POST", {
          parentId,
        });
      else if (mode === "rename")
        result = await api(`/entities/${action.kind}/${action.id}`, "PATCH", {
          title,
          slug,
          description,
        });
      else
        result = await api("/entities", "POST", {
          kind: action.kind,
          title,
          slug,
          description,
          ...(action.kind === "subject" ? {} : { parentId }),
        });
      await refresh();
      close();
      if (mode === "create" && action.kind === "page")
        router.push(`/admin/editor/${result.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save content.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog ref={ref} onCancel={close} className="cms-dialog">
      <form onSubmit={submit}>
        <div className="cms-heading">
          <h2 className="type-subheading">
            {mode === "create"
              ? "Create"
              : mode === "rename"
                ? "Rename"
                : "Move"}{" "}
            {action.kind}
          </h2>
          <button type="button" aria-label="Close dialog" onClick={close}>
            ×
          </button>
        </div>
        {mode !== "rename" && action.kind !== "subject" && (
          <label>
            Parent {parentKind}
            <select
              required
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
            >
              <option value="">Choose a {parentKind}</option>
              {parents.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {mode !== "move" && (
          <>
            <label>
              Title
              <input
                required
                maxLength={200}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!slugTouched)
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, ""),
                    );
                }}
              />
            </label>
            <label>
              URL slug
              <input
                required
                maxLength={100}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
              />
            </label>
            <label>
              Description
              <textarea
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="cms-error">
            {error}
          </p>
        )}
        <div className="cms-actions">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit" className="cms-primary" disabled={busy}>
            {busy
              ? "Saving…"
              : mode === "move"
                ? "Move content"
                : "Save content"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
export type AdminNode = DashboardData["nodes"][number];
