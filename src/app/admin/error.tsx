"use client";
import Link from "next/link";
export default function AdminError({ retry }: { retry: () => void }) {
  return (
    <main id="main" className="index-page light-grid grid-surface">
      <div className="index-heading">
        <span className="type-label">[ ADMIN / SERVICE UNAVAILABLE ]</span>
        <h1 className="type-page-title">Admin unavailable.</h1>
        <p className="type-subtitle">
          Server configuration or database access failed. Check the terminal
          logs, complete owner setup, then try again.
        </p>
        <p className="type-body">
          Your session has not been granted access. This error does not redirect
          repeatedly.
        </p>
        <button className="brutalist-button type-button" onClick={retry}>
          TRY AGAIN
        </button>
        <p className="type-body">
          <Link href="/admin/login">Return to admin sign in →</Link>
        </p>
      </div>
    </main>
  );
}
