import { readFileSync, writeFileSync } from "node:fs";
import { getDb, closeDb } from "../src/server/db";
import { sql } from "drizzle-orm";
import { createPublicStore } from "../src/server/content/public";

async function main() {
  const mode = process.argv[2];
  const file = process.argv[3];
  if (
    !["--capture", "--verify"].includes(mode) ||
    !/^\.env\.hierarchy-[a-z-]+$/.test(file ?? "")
  )
    throw new Error("Invalid verification arguments");
  const db = getDb();
  const sources: Record<string, string> = {
    subjects: "SELECT * FROM subjects",
    chapters: "SELECT * FROM chapters",
    pages: "SELECT id,title,description,created_at,updated_at FROM pages",
    drafts: "SELECT * FROM page_drafts",
    snapshots: "SELECT * FROM published_snapshots",
    media: "SELECT * FROM media_assets",
    mediaReferences: "SELECT * FROM snapshot_media",
    internalLinks: "SELECT * FROM internal_links",
    credentials: "SELECT * FROM admin_credentials",
    sessions:
      "SELECT id,token_hash,credential_id,credential_version,expires_at,created_at FROM admin_sessions",
  };
  const state: Record<string, unknown> = {};
  for (const [key, query] of Object.entries(sources)) {
    const result = await db.execute(
      sql.raw(
        `SELECT count(*)::int AS count, md5(coalesce(string_agg(md5(to_jsonb(t)::text), '' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM (${query}) t`,
      ),
    );
    state[key] = result.rows[0];
  }
  if (mode === "--capture") {
    writeFileSync(file, JSON.stringify(state), { mode: 0o600 });
    console.log(
      "Captured content/authentication integrity fingerprints privately.",
    );
    return;
  }
  const before = JSON.parse(readFileSync(file, "utf8"));
  for (const key of Object.keys(sources))
    if (JSON.stringify(before[key]) !== JSON.stringify(state[key]))
      throw new Error(`Integrity mismatch: ${key}`);
  const invalid = await db.execute(
    sql`SELECT id FROM pages WHERE chapter_id IS NULL`,
  );
  if (invalid.rows.length) throw new Error("Missing chapter parents");
  const visibleTopics = await db.execute(
    sql`SELECT id FROM recycle_entries WHERE kind = 'topic' AND restored_at IS NULL`,
  );
  if (visibleTopics.rows.length) throw new Error("Unconverted recycle entries");
  const tree = await createPublicStore(db).library();
  for (const subject of tree)
    for (const chapter of subject.chapters) {
      if ("topics" in chapter) throw new Error("Legacy public tree");
      for (const page of chapter.pages)
        if (page.path.split("/").length !== 5)
          throw new Error("Incorrect public URL depth");
    }
  console.log(
    "PASS: all existing page IDs, drafts, snapshots, media references, internal links, credentials and sessions preserved; three-level hierarchy verified.",
  );
}
main()
  .catch((error) => {
    console.error(
      error instanceof Error && error.message.startsWith("Integrity mismatch")
        ? error.message
        : "Hierarchy verification failed. Inspect configuration/schema locally; no credentials printed.",
    );
    process.exitCode = 1;
  })
  .finally(closeDb);
