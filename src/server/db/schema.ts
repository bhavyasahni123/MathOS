import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  jsonb,
  boolean,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import type { BlockDocument } from "../validation";

const timestamps = () => ({
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
export const recycleEntries = pgTable(
  "recycle_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    kind: text("kind").notNull(),
    entityId: uuid("entity_id").notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    restoredAt: timestamp("restored_at", { withTimezone: true }),
  },
  (t) => [
    index("recycle_entity_idx").on(t.kind, t.entityId),
    check(
      "recycle_kind_check",
      sql`${t.kind} in ('subject','chapter','topic','page')`,
    ),
  ],
);
const common = () => ({
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  slug: text("slug").notNull(),
  description: text("description").notNull().default(""),
  position: integer("position").notNull().default(0),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  recycleEntryId: uuid("recycle_entry_id").references(() => recycleEntries.id),
  ...timestamps(),
});
export const subjects = pgTable("subjects", common(), (t) => [
  uniqueIndex("subjects_live_slug_uq")
    .on(t.slug)
    .where(sql`${t.deletedAt} is null`),
  index("subjects_order_idx").on(t.position),
  check("subjects_position_check", sql`${t.position} >= 0`),
  check("subjects_slug_check", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
]);
export const chapters = pgTable(
  "chapters",
  {
    ...common(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
  },
  (t) => [
    uniqueIndex("chapters_live_slug_uq")
      .on(t.subjectId, t.slug)
      .where(sql`${t.deletedAt} is null`),
    index("chapters_parent_order_idx").on(t.subjectId, t.position),
    check("chapters_position_check", sql`${t.position} >= 0`),
    check("chapters_slug_check", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);
// Historical topic records are retained for migration provenance only.
export const legacyTopics = pgTable(
  "topics",
  {
    ...common(),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
  },
  (t) => [
    uniqueIndex("topics_live_slug_uq")
      .on(t.chapterId, t.slug)
      .where(sql`${t.deletedAt} is null`),
    index("topics_parent_order_idx").on(t.chapterId, t.position),
    check("topics_position_check", sql`${t.position} >= 0`),
    check("topics_slug_check", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);
export const pages = pgTable(
  "pages",
  {
    ...common(),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "restrict" }),
    legacyTopicId: uuid("topic_id").references(() => legacyTopics.id, {
      onDelete: "set null",
    }),
  },
  (t) => [
    uniqueIndex("pages_live_slug_uq")
      .on(t.chapterId, t.slug)
      .where(sql`${t.deletedAt} is null`),
    index("pages_parent_order_idx").on(t.chapterId, t.position),
    check("pages_position_check", sql`${t.position} >= 0`),
    check("pages_slug_check", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);
export const pageDrafts = pgTable(
  "page_drafts",
  {
    pageId: uuid("page_id")
      .primaryKey()
      .references(() => pages.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    document: jsonb("document").$type<BlockDocument>().notNull(),
    version: integer("version").notNull().default(1),
    ...timestamps(),
  },
  (t) => [
    check("draft_version_check", sql`${t.version} > 0`),
    check("draft_document_check", sql`jsonb_typeof(${t.document}) = 'object'`),
  ],
);
export const publishedSnapshots = pgTable(
  "published_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "restrict" }),
    revision: integer("revision").notNull(),
    draftVersion: integer("draft_version").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    document: jsonb("document").$type<BlockDocument>().notNull(),
    isCurrent: boolean("is_current").notNull().default(true),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("snapshot_revision_uq").on(t.pageId, t.revision),
    uniqueIndex("snapshot_current_uq")
      .on(t.pageId)
      .where(sql`${t.isCurrent}`),
    index("snapshot_page_idx").on(t.pageId),
    check(
      "snapshot_revision_check",
      sql`${t.revision} > 0 and ${t.draftVersion} > 0`,
    ),
    check(
      "snapshot_document_check",
      sql`jsonb_typeof(${t.document}) = 'object'`,
    ),
  ],
);
export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull().default("cloudinary"),
    providerId: text("provider_id"),
    resourceType: text("resource_type").notNull().default("image"),
    status: text("status").notNull().default("pending"),
    width: integer("width"),
    height: integer("height"),
    bytes: integer("bytes"),
    alt: text("alt").notNull().default(""),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex("media_provider_id_uq").on(t.provider, t.providerId),
    check(
      "media_status_check",
      sql`${t.status} in ('pending','ready','failed')`,
    ),
    check(
      "media_dimensions_check",
      sql`(${t.width} is null or ${t.width} > 0) and (${t.height} is null or ${t.height} > 0) and (${t.bytes} is null or ${t.bytes} >= 0)`,
    ),
  ],
);
export const snapshotMedia = pgTable(
  "snapshot_media",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    snapshotId: uuid("snapshot_id")
      .notNull()
      .references(() => publishedSnapshots.id),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => mediaAssets.id),
  },
  (t) => [
    uniqueIndex("snapshot_media_uq").on(t.snapshotId, t.mediaId),
    index("snapshot_media_asset_idx").on(t.mediaId),
  ],
);
export const internalLinks = pgTable(
  "internal_links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    snapshotId: uuid("snapshot_id")
      .notNull()
      .references(() => publishedSnapshots.id),
    targetPageId: uuid("target_page_id")
      .notNull()
      .references(() => pages.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("internal_link_uq").on(t.snapshotId, t.targetPageId),
    index("internal_link_target_idx").on(t.targetPageId),
  ],
);
export const urlRedirects = pgTable(
  "url_redirects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fromPath: text("from_path").notNull(),
    toPath: text("to_path").notNull(),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex("redirect_from_uq").on(t.fromPath),
    check("redirect_different_check", sql`${t.fromPath} <> ${t.toPath}`),
    check(
      "redirect_local_path_check",
      sql`${t.fromPath} ~ '^/library(/[a-z0-9]+(-[a-z0-9]+)*){1,4}$' and ${t.toPath} ~ '^/library(/[a-z0-9]+(-[a-z0-9]+)*){1,4}$'`,
    ),
  ],
);
// A single row serializes hierarchy writes and publication transactions across instances.
export const cmsState = pgTable(
  "cms_state",
  { id: integer("id").primaryKey() },
  (t) => [check("cms_state_singleton_check", sql`${t.id} = 1`)],
);
export const adminCredentials = pgTable(
  "admin_credentials",
  {
    id: integer("id").primaryKey(),
    passwordHash: text("password_hash").notNull(),
    version: integer("version").notNull().default(1),
    ...timestamps(),
  },
  (t) => [
    check("credentials_singleton_check", sql`${t.id} = 1`),
    check("credential_version_check", sql`${t.version} > 0`),
    check("credential_hash_check", sql`${t.passwordHash} like '$argon2id$%'`),
  ],
);
export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tokenHash: text("token_hash").notNull(),
    credentialId: integer("credential_id")
      .notNull()
      .default(1)
      .references(() => adminCredentials.id, { onDelete: "cascade" }),
    credentialVersion: integer("credential_version").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("session_token_uq").on(t.tokenHash),
    index("session_expiry_idx").on(t.expiresAt),
    check("session_hash_check", sql`${t.tokenHash} ~ '^[0-9a-f]{64}$'`),
    check(
      "session_lifetime_check",
      sql`${t.expiresAt} > ${t.createdAt} and ${t.credentialVersion} > 0`,
    ),
  ],
);
export const loginLimits = pgTable(
  "login_limits",
  {
    key: text("key").primaryKey(),
    attempts: integer("attempts").notNull(),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("login_limit_reset_idx").on(t.resetAt),
    check("login_attempts_check", sql`${t.attempts} > 0`),
  ],
);
