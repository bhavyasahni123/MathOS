import Link from "next/link";
export default function NotFound() {
  return (
    <main id="main" className="index-page light-grid grid-surface">
      <div className="index-heading">
        <span className="type-label">[ ERROR / 404 ]</span>
        <h1 className="type-page-title">Uncharted territory.</h1>
        <p className="type-subtitle">
          This entry does not exist in the archive.
        </p>
        <Link className="brutalist-button type-button" href="/library">
          RETURN TO THE ARCHIVE ↗
        </Link>
      </div>
    </main>
  );
}
