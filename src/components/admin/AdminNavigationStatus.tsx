"use client";

import { useLinkStatus } from "next/link";

export function AdminNavigationStatus() {
  const { pending } = useLinkStatus();
  return (
    <span className="cms-nav-status" role="status" aria-live="polite">
      {pending && <span className="sr-only">Opening section…</span>}
      <span className="cms-nav-pending" data-pending={pending} aria-hidden="true" />
    </span>
  );
}
