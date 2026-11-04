"use client";
export default function LibraryError({ retry }: { retry: () => void }) {
  return (
    <main id="main" className="index-page light-grid grid-surface">
      <h1 className="type-page-title">Archive unavailable.</h1>
      <p className="type-subtitle">
        The archive could not be loaded. Please try again.
      </p>
      <button onClick={retry} className="brutalist-button type-button">
        TRY AGAIN
      </button>
    </main>
  );
}
