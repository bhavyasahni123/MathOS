CREATE TABLE "admin_credentials" (
	"id" integer PRIMARY KEY NOT NULL,
	"password_hash" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credentials_singleton_check" CHECK ("admin_credentials"."id" = 1),
	CONSTRAINT "credential_version_check" CHECK ("admin_credentials"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "admin_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" text NOT NULL,
	"credential_version" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chapters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"deleted_at" timestamp with time zone,
	"recycle_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"subject_id" uuid NOT NULL,
	CONSTRAINT "chapters_position_check" CHECK ("chapters"."position" >= 0),
	CONSTRAINT "chapters_slug_check" CHECK ("chapters"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
--> statement-breakpoint
CREATE TABLE "cms_state" (
	"id" integer PRIMARY KEY NOT NULL,
	CONSTRAINT "cms_state_singleton_check" CHECK ("cms_state"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "internal_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"snapshot_id" uuid NOT NULL,
	"target_page_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "login_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"attempts" integer NOT NULL,
	"reset_at" timestamp with time zone NOT NULL,
	CONSTRAINT "login_attempts_check" CHECK ("login_limits"."attempts" > 0)
);
--> statement-breakpoint
CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text DEFAULT 'cloudinary' NOT NULL,
	"provider_id" text,
	"resource_type" text DEFAULT 'image' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"width" integer,
	"height" integer,
	"bytes" integer,
	"alt" text DEFAULT '' NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_status_check" CHECK ("media_assets"."status" in ('pending','ready','failed')),
	CONSTRAINT "media_dimensions_check" CHECK (("media_assets"."width" is null or "media_assets"."width" > 0) and ("media_assets"."height" is null or "media_assets"."height" > 0) and ("media_assets"."bytes" is null or "media_assets"."bytes" >= 0))
);
--> statement-breakpoint
CREATE TABLE "page_drafts" (
	"page_id" uuid PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"document" jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "draft_version_check" CHECK ("page_drafts"."version" > 0),
	CONSTRAINT "draft_document_check" CHECK (jsonb_typeof("page_drafts"."document") = 'object')
);
--> statement-breakpoint
CREATE TABLE "pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"deleted_at" timestamp with time zone,
	"recycle_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"topic_id" uuid NOT NULL,
	CONSTRAINT "pages_position_check" CHECK ("pages"."position" >= 0),
	CONSTRAINT "pages_slug_check" CHECK ("pages"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
--> statement-breakpoint
CREATE TABLE "published_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"draft_version" integer NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"document" jsonb NOT NULL,
	"is_current" boolean DEFAULT true NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "snapshot_revision_check" CHECK ("published_snapshots"."revision" > 0 and "published_snapshots"."draft_version" > 0),
	CONSTRAINT "snapshot_document_check" CHECK (jsonb_typeof("published_snapshots"."document") = 'object')
);
--> statement-breakpoint
CREATE TABLE "recycle_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"deleted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"restored_at" timestamp with time zone,
	CONSTRAINT "recycle_kind_check" CHECK ("recycle_entries"."kind" in ('subject','chapter','topic','page'))
);
--> statement-breakpoint
CREATE TABLE "snapshot_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"snapshot_id" uuid NOT NULL,
	"media_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"deleted_at" timestamp with time zone,
	"recycle_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subjects_position_check" CHECK ("subjects"."position" >= 0),
	CONSTRAINT "subjects_slug_check" CHECK ("subjects"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
--> statement-breakpoint
CREATE TABLE "topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"deleted_at" timestamp with time zone,
	"recycle_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"chapter_id" uuid NOT NULL,
	CONSTRAINT "topics_position_check" CHECK ("topics"."position" >= 0),
	CONSTRAINT "topics_slug_check" CHECK ("topics"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
--> statement-breakpoint
CREATE TABLE "url_redirects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from_path" text NOT NULL,
	"to_path" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "redirect_different_check" CHECK ("url_redirects"."from_path" <> "url_redirects"."to_path"),
	CONSTRAINT "redirect_local_path_check" CHECK ("url_redirects"."from_path" ~ '^/library(/[a-z0-9]+(-[a-z0-9]+)*){1,4}$' and "url_redirects"."to_path" ~ '^/library(/[a-z0-9]+(-[a-z0-9]+)*){1,4}$')
);
--> statement-breakpoint
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_recycle_entry_id_recycle_entries_id_fk" FOREIGN KEY ("recycle_entry_id") REFERENCES "public"."recycle_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "internal_links" ADD CONSTRAINT "internal_links_snapshot_id_published_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."published_snapshots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "internal_links" ADD CONSTRAINT "internal_links_target_page_id_pages_id_fk" FOREIGN KEY ("target_page_id") REFERENCES "public"."pages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_drafts" ADD CONSTRAINT "page_drafts_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pages" ADD CONSTRAINT "pages_recycle_entry_id_recycle_entries_id_fk" FOREIGN KEY ("recycle_entry_id") REFERENCES "public"."recycle_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pages" ADD CONSTRAINT "pages_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "published_snapshots" ADD CONSTRAINT "published_snapshots_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snapshot_media" ADD CONSTRAINT "snapshot_media_snapshot_id_published_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."published_snapshots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snapshot_media" ADD CONSTRAINT "snapshot_media_media_id_media_assets_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_recycle_entry_id_recycle_entries_id_fk" FOREIGN KEY ("recycle_entry_id") REFERENCES "public"."recycle_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topics" ADD CONSTRAINT "topics_recycle_entry_id_recycle_entries_id_fk" FOREIGN KEY ("recycle_entry_id") REFERENCES "public"."recycle_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topics" ADD CONSTRAINT "topics_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "session_token_uq" ON "admin_sessions" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "session_expiry_idx" ON "admin_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "chapters_live_slug_uq" ON "chapters" USING btree ("subject_id","slug") WHERE "chapters"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "chapters_parent_order_idx" ON "chapters" USING btree ("subject_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "internal_link_uq" ON "internal_links" USING btree ("snapshot_id","target_page_id");--> statement-breakpoint
CREATE INDEX "internal_link_target_idx" ON "internal_links" USING btree ("target_page_id");--> statement-breakpoint
CREATE INDEX "login_limit_reset_idx" ON "login_limits" USING btree ("reset_at");--> statement-breakpoint
CREATE UNIQUE INDEX "media_provider_id_uq" ON "media_assets" USING btree ("provider","provider_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pages_live_slug_uq" ON "pages" USING btree ("topic_id","slug") WHERE "pages"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "pages_parent_order_idx" ON "pages" USING btree ("topic_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "snapshot_revision_uq" ON "published_snapshots" USING btree ("page_id","revision");--> statement-breakpoint
CREATE UNIQUE INDEX "snapshot_current_uq" ON "published_snapshots" USING btree ("page_id") WHERE "published_snapshots"."is_current";--> statement-breakpoint
CREATE INDEX "snapshot_page_idx" ON "published_snapshots" USING btree ("page_id");--> statement-breakpoint
CREATE INDEX "recycle_entity_idx" ON "recycle_entries" USING btree ("kind","entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "snapshot_media_uq" ON "snapshot_media" USING btree ("snapshot_id","media_id");--> statement-breakpoint
CREATE INDEX "snapshot_media_asset_idx" ON "snapshot_media" USING btree ("media_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_live_slug_uq" ON "subjects" USING btree ("slug") WHERE "subjects"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "subjects_order_idx" ON "subjects" USING btree ("position");--> statement-breakpoint
CREATE UNIQUE INDEX "topics_live_slug_uq" ON "topics" USING btree ("chapter_id","slug") WHERE "topics"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "topics_parent_order_idx" ON "topics" USING btree ("chapter_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "redirect_from_uq" ON "url_redirects" USING btree ("from_path");