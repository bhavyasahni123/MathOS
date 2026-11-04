-- Flatten Subject > Chapter > Topic > Page without changing page IDs,
-- draft documents, publication snapshots, media links or credentials.
-- Drizzle executes migrations transactionally. Stop old app instances first.
LOCK TABLE subjects, chapters, topics, pages, recycle_entries, url_redirects IN ACCESS EXCLUSIVE MODE;
ALTER TABLE pages ADD COLUMN chapter_id uuid;
DROP INDEX pages_live_slug_uq;
DROP INDEX pages_parent_order_idx;

CREATE TEMP TABLE hierarchy_old_paths ON COMMIT DROP AS
SELECT p.id AS page_id, '/library/' || s.slug || '/' || c.slug || '/' || t.slug || '/' || p.slug AS old_path
FROM pages p JOIN topics t ON t.id = p.topic_id
JOIN chapters c ON c.id = t.chapter_id JOIN subjects s ON s.id = c.subject_id;

-- Carry former topic deletion state onto pages, keeping hidden pages private.
UPDATE pages p SET chapter_id = t.chapter_id,
  deleted_at = COALESCE(p.deleted_at, t.deleted_at),
  recycle_entry_id = COALESCE(p.recycle_entry_id, t.recycle_entry_id)
FROM topics t WHERE p.topic_id = t.id;

-- Give each flattened sibling a deterministic order. Preserve the first
-- occurrence of each slug; disambiguate later collisions using stable page IDs.
CREATE TEMP TABLE hierarchy_page_order ON COMMIT DROP AS
SELECT p.id, p.chapter_id, (row_number() OVER (
  PARTITION BY p.chapter_id ORDER BY t.position, t.id, p.position, p.id
) - 1)::integer AS new_position
FROM pages p JOIN topics t ON t.id = p.topic_id;
CREATE TEMP TABLE hierarchy_slug_allocations (
  chapter_id uuid, slug text, PRIMARY KEY (chapter_id, slug)
) ON COMMIT DROP;
DO $$
DECLARE item record; candidate text; suffix integer;
BEGIN
  FOR item IN SELECT p.*, o.new_position FROM pages p
    JOIN hierarchy_page_order o ON o.id = p.id ORDER BY p.chapter_id, o.new_position
  LOOP
    candidate := item.slug; suffix := 0;
    WHILE EXISTS (SELECT 1 FROM hierarchy_slug_allocations a
      WHERE a.chapter_id = item.chapter_id AND a.slug = candidate)
    LOOP
      suffix := suffix + 1;
      candidate := left(item.slug, 50) || '-' || replace(item.id::text, '-', '')
        || CASE WHEN suffix > 1 THEN '-' || suffix::text ELSE '' END;
    END LOOP;
    INSERT INTO hierarchy_slug_allocations VALUES (item.chapter_id, candidate);
    UPDATE pages SET slug = candidate, position = item.new_position WHERE id = item.id;
  END LOOP;
END $$;

-- A recycled topic becomes independently restorable page entries. Historical
-- topic entries stay archived and cannot appear as active recycle-bin items.
DO $$
DECLARE item record; new_entry uuid;
BEGIN
  FOR item IN SELECT p.id, p.deleted_at FROM pages p
    LEFT JOIN recycle_entries r ON r.id = p.recycle_entry_id
    WHERE r.kind = 'topic' OR (p.deleted_at IS NOT NULL AND p.recycle_entry_id IS NULL)
  LOOP
    INSERT INTO recycle_entries(kind, entity_id, deleted_at)
      VALUES ('page', item.id, COALESCE(item.deleted_at, now())) RETURNING id INTO new_entry;
    UPDATE pages SET recycle_entry_id = new_entry WHERE id = item.id;
  END LOOP;
END $$;
UPDATE recycle_entries SET restored_at = COALESCE(restored_at, now()) WHERE kind = 'topic';

CREATE TEMP TABLE hierarchy_path_changes ON COMMIT DROP AS
SELECT DISTINCT ON (old_path) old_path, new_path FROM (
SELECT old.old_path, '/library/' || s.slug || '/' || c.slug || '/' || p.slug AS new_path, (p.deleted_at IS NULL) AS active
FROM hierarchy_old_paths old JOIN pages p ON p.id = old.page_id
JOIN chapters c ON c.id = p.chapter_id JOIN subjects s ON s.id = c.subject_id
UNION ALL
SELECT '/library/' || s.slug || '/' || c.slug || '/' || t.slug,
       '/library/' || s.slug || '/' || c.slug, (t.deleted_at IS NULL) AS active
FROM topics t JOIN chapters c ON c.id = t.chapter_id JOIN subjects s ON s.id = c.subject_id
) changes ORDER BY old_path, active DESC, new_path;

-- Retarget older redirects too, removing identities before the CHECK is hit.
DELETE FROM url_redirects r USING hierarchy_path_changes m
WHERE r.to_path = m.old_path AND r.from_path = m.new_path;
UPDATE url_redirects r SET to_path = m.new_path, updated_at = now()
FROM hierarchy_path_changes m WHERE r.to_path = m.old_path;
INSERT INTO url_redirects(from_path, to_path)
SELECT m.old_path, m.new_path FROM hierarchy_path_changes m
WHERE m.old_path <> m.new_path AND NOT EXISTS (
  SELECT 1 FROM pages p JOIN chapters c ON c.id = p.chapter_id
  JOIN subjects s ON s.id = c.subject_id
  WHERE '/library/' || s.slug || '/' || c.slug || '/' || p.slug = m.old_path
)
ON CONFLICT (from_path) DO UPDATE SET to_path = EXCLUDED.to_path, updated_at = now();

ALTER TABLE pages ALTER COLUMN chapter_id SET NOT NULL;
ALTER TABLE pages ALTER COLUMN topic_id DROP NOT NULL;
ALTER TABLE pages DROP CONSTRAINT pages_topic_id_topics_id_fk;
ALTER TABLE pages ADD CONSTRAINT pages_chapter_id_chapters_id_fk
  FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE RESTRICT;
ALTER TABLE pages ADD CONSTRAINT pages_topic_id_topics_id_fk
  FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE SET NULL;
-- Archived topic metadata must not prevent deliberate chapter purges.
ALTER TABLE topics DROP CONSTRAINT topics_chapter_id_chapters_id_fk;
ALTER TABLE topics ADD CONSTRAINT topics_chapter_id_chapters_id_fk
  FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX pages_live_slug_uq ON pages(chapter_id, slug) WHERE deleted_at IS NULL;
CREATE INDEX pages_parent_order_idx ON pages(chapter_id, position);
