"use client";
/* eslint-disable @next/next/no-img-element -- Private media previews require the session cookie. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAdminData, type DashboardData } from "./AdminFrame";
import { ContentExplorer } from "./ContentExplorer";
import { NodeDialog, type NodeAction } from "./NodeDialog";
import { api, uploadImage } from "./api";
import { PermanentDeleteDialog } from "./PermanentDeleteDialog";
function date(value: string) {
  return new Date(value).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
function PageList({ entries }: { entries: DashboardData["entries"] }) {
  return (
    <div className="cms-table-scroll">
      <table className="cms-table">
        <thead>
          <tr>
            <th>Page</th>
            <th>Status</th>
            <th>Last edited</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.pageId}>
              <td>
                <Link href={`/admin/editor/${entry.pageId}`}>
                  {entry.title}
                </Link>
                <small>{entry.path}</small>
              </td>
              <td>
                <span
                  className={`cms-badge ${entry.published ? "is-published" : ""}`}
                >
                  {entry.published
                    ? entry.unpublishedChanges
                      ? "Unpublished changes"
                      : "Published"
                    : "Draft"}
                </span>
              </td>
              <td>{date(entry.updatedAt)}</td>
              <td>
                <Link
                  href={`/admin/editor/${entry.pageId}`}
                  className="cms-link"
                >
                  Edit ↗
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!entries.length && (
        <p className="cms-empty">No pages in this view yet.</p>
      )}
    </div>
  );
}
type Asset = {
  id: string;
  alt: string;
  bytes: number | null;
  width: number | null;
  height: number | null;
  createdAt: string;
};
export function MediaLibrary() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const { refresh } = useAdminData();
  async function load() {
    try {
      const result = await api<{ assets: Asset[]; configured: boolean }>(
        "/media",
      );
      setAssets(result.assets);
      setConfigured(result.configured);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load media.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void Promise.resolve().then(load);
  }, []); // Media query is independent of overview statistics.
  async function upload(files: FileList | File[]) {
    if (progress !== null) return;
    setError("");
    try {
      for (const file of Array.from(files)) {
        setProgress(0);
        await uploadImage(file, setProgress);
      }
      await load();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setProgress(null);
    }
  }
  return (
    <section
      className="cms-panel"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (configured) void upload(e.dataTransfer.files);
      }}
      onPaste={(e) => {
        if (configured && e.clipboardData.files.length) {
          e.preventDefault();
          void upload(e.clipboardData.files);
        }
      }}
    >
      <div className="cms-heading">
        <h2 className="type-subheading">Media library</h2>
        <label className="cms-upload-button">
          Upload images
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            disabled={!configured || progress !== null}
            onChange={(e) => {
              if (e.target.files) void upload(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {!configured && !loading && (
        <p className="cms-notice">
          Uploads are unavailable. Add the three Cloudinary credentials to the
          server environment to enable them.
        </p>
      )}
      <p className="type-small cms-muted">
        Drop or paste local images here. PNG, JPEG, and WebP up to 3 MiB. Remote
        image URLs are disabled.
      </p>
      {progress !== null && (
        <p role="status">
          {progress < 100 ? `Uploading ${progress}%` : "Processing image…"}
        </p>
      )}
      {error && (
        <p className="cms-error" role="alert">
          {error}
        </p>
      )}
      <div className="cms-media-grid">
        {assets.map((asset) => (
          <figure key={asset.id}>
            <img
              src={`/api/media/${asset.id}`}
              alt={asset.alt}
              loading="lazy"
            />
            <figcaption>
              <strong>{asset.alt || "Image"}</strong>
              <small>
                {asset.width} × {asset.height} ·{" "}
                {Math.round((asset.bytes ?? 0) / 1024)} KiB
              </small>
              <small>{date(asset.createdAt)}</small>
              <button
                onClick={async () => {
                  if (
                    !window.confirm(
                      "Delete this image permanently from Cloudinary? Referenced images cannot be deleted.",
                    )
                  )
                    return;
                  try {
                    await api(`/media/${asset.id}`, "DELETE");
                    await load();
                    await refresh();
                  } catch (e) {
                    setError(
                      e instanceof Error ? e.message : "Deletion failed.",
                    );
                  }
                }}
              >
                Delete image
              </button>
            </figcaption>
          </figure>
        ))}
      </div>
      {!assets.length && !loading && (
        <p className="cms-empty">No uploaded images yet.</p>
      )}
    </section>
  );
}
function RecycleBin() {
  const { data, refresh } = useAdminData();
  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    entityId: string;
    kind: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [entries, setEntries] = useState<
    { id: string; kind: string; entityId: string; deletedAt: string }[]
  >([]);
  const [error, setError] = useState("");
  async function load() {
    try {
      setEntries(await api("/recycle"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load recycle bin.");
    }
  }
  useEffect(() => {
    void Promise.resolve().then(load);
  }, []);
  async function change(id: string, purge: boolean, entityId: string) {
    setBusy(true);
    setError("");
    try {
      await api(
        `/recycle/${id}/${purge ? "purge" : "restore"}`,
        "POST",
        purge ? { confirmation: entityId } : {},
      );
      await load();
      await refresh();
      setError("");
      setPendingDelete(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Operation failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="cms-panel">
      <h2 className="type-subheading">Recycle bin</h2>
      <p className="type-small cms-muted">
        Restore a subtree with its stable IDs. Independent deleted descendants
        stay recycled. Permanent deletion is blocked when other notes still
        reference the content.
      </p>
      {error && (
        <p className="cms-error" role="alert">
          {error}
        </p>
      )}
      {entries.map((entry) => (
        <div className="cms-recycle-row" key={entry.id}>
          <div>
            <strong>
              {data?.nodes.find((n) => n.id === entry.entityId)?.title ??
                entry.kind}
            </strong>
            <small>
              {entry.kind} · deleted {date(entry.deletedAt)}
            </small>
          </div>
          <div className="cms-actions">
            <button
              disabled={busy}
              onClick={() => void change(entry.id, false, entry.entityId)}
            >
              Restore
            </button>
            <button
              className="cms-danger"
              disabled={busy}
              onClick={() => {
                setError("");
                setPendingDelete(entry);
              }}
            >
              Delete permanently
            </button>
          </div>
        </div>
      ))}
      {!entries.length && (
        <p className="cms-empty">The recycle bin is empty.</p>
      )}
      {pendingDelete && (
        <PermanentDeleteDialog
          title={
            data?.nodes.find((node) => node.id === pendingDelete.entityId)
              ?.title ?? pendingDelete.kind
          }
          busy={busy}
          error={error}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() =>
            void change(pendingDelete.id, true, pendingDelete.entityId)
          }
        />
      )}
    </section>
  );
}
function Settings() {
  const [settings, setSettings] = useState<{
    database: boolean;
    cloudinary: boolean;
    origin: string;
    secureCookies: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<typeof settings>("/settings")
      .then(setSettings)
      .catch((e) => setError(e.message));
  }, []);
  return (
    <section className="cms-panel">
      <h2 className="type-subheading">Workspace settings</h2>
      {error && <p className="cms-error">{error}</p>}
      {settings && (
        <dl className="cms-settings">
          <dt>Database</dt>
          <dd>{settings.database ? "Connected" : "Unavailable"}</dd>
          <dt>Media provider</dt>
          <dd>
            {settings.cloudinary
              ? "Cloudinary configured"
              : "Cloudinary credentials missing"}
          </dd>
          <dt>Browser origin</dt>
          <dd>{settings.origin}</dd>
          <dt>Secure cookies</dt>
          <dd>
            {settings.secureCookies
              ? "HTTPS / Secure / HttpOnly"
              : "Local HTTP / HttpOnly"}
          </dd>
        </dl>
      )}
    </section>
  );
}
export function AdminDashboard({ section }: { section: string }) {
  const { data } = useAdminData();
  const [action, setAction] = useState<NodeAction | null>(null);
  const title = (
    {
      overview: "Your knowledge, organized.",
      content: "Content library.",
      drafts: "Work in progress.",
      published: "The published archive.",
      media: "Media library.",
      recycle: "Recycle bin.",
      settings: "Workspace settings.",
    } as Record<string, string>
  )[section];
  return (
    <div className="cms-page">
      <header className="cms-page-header">
        <span className="type-label">
          [ MATH/OS / {section.toUpperCase()} ]
        </span>
        <h1 className="type-page-title">{title}</h1>
        <p className="type-small cms-muted">
          Build carefully. Publish deliberately.
        </p>
      </header>
      {!data ? (
        <p role="status">Loading workspace…</p>
      ) : (
        <>
          {section === "overview" && (
            <>
              <div className="cms-stats">
                {Object.entries(data.stats).map(([label, value]) => (
                  <div key={label}>
                    <span className="type-label">{label.toUpperCase()}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <section className="cms-panel">
                <div className="cms-heading">
                  <h2 className="type-subheading">Start building.</h2>
                  <span className="type-label">QUICK ACTIONS / 01</span>
                </div>
                <div className="cms-quick-actions">
                  {(["subject", "chapter", "page"] as const).map((kind) => (
                    <button key={kind} onClick={() => setAction({ kind })}>
                      + Create {kind}
                    </button>
                  ))}
                  {data.entries.find(
                    (e) => !e.published || e.unpublishedChanges,
                  ) && (
                    <Link
                      className="cms-link"
                      href={`/admin/editor/${data.entries.find((e) => !e.published || e.unpublishedChanges)!.pageId}`}
                    >
                      Continue latest draft ↗
                    </Link>
                  )}
                </div>
              </section>
              <section className="cms-panel">
                <div className="cms-heading">
                  <h2 className="type-subheading">Recently edited</h2>
                  <Link href="/admin/content" className="cms-link">
                    ALL CONTENT ↗
                  </Link>
                </div>
                <PageList entries={data.entries.slice(0, 8)} />
              </section>
            </>
          )}
          {section === "content" && <ContentExplorer />}
          {(section === "drafts" || section === "published") && (
            <section className="cms-panel">
              <PageList
                entries={data.entries.filter((e) =>
                  section === "published"
                    ? e.published
                    : !e.published || e.unpublishedChanges,
                )}
              />
            </section>
          )}
          {section === "media" && <MediaLibrary />}
          {section === "recycle" && <RecycleBin />}
          {section === "settings" && <Settings />}
        </>
      )}
      {action && <NodeDialog action={action} close={() => setAction(null)} />}
    </div>
  );
}
