export default function AdminLoading() {
  return (
    <div className="cms-page cms-loading" role="status" aria-live="polite" aria-busy="true">
      <p className="type-label cms-muted">Opening workspace…</p>
      <div className="cms-loading-heading" aria-hidden="true" />
      <div className="cms-panel cms-loading-panel" aria-hidden="true" />
    </div>
  );
}
