"use client";

import { useEffect, useRef } from "react";

export function PermanentDeleteDialog({
  title,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  title: string;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector("button")?.focus();
  }, []);

  return (
    <dialog
      ref={ref}
      className="cms-dialog"
      aria-labelledby="permanent-delete-title"
      aria-describedby="permanent-delete-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <h2 id="permanent-delete-title" className="type-subheading">
        Delete permanently?
      </h2>
      <p id="permanent-delete-description" className="type-small">
        Permanently delete “{title}” and its contents? This cannot be undone.
      </p>
      {error && (
        <p className="cms-error" role="alert">
          {error}
        </p>
      )}
      <div className="cms-actions">
        <button type="button" disabled={busy} onClick={onCancel}>
          No
        </button>
        <button
          type="button"
          className="cms-danger"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Deleting…" : "Yes, delete permanently"}
        </button>
      </div>
    </dialog>
  );
}
