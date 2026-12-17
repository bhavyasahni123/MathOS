import "server-only";
import { and, eq, inArray, isNull, max, sql } from "drizzle-orm";
import type { z } from "zod";
import type { Database } from "../db";
import * as tables from "../db/schema";
import { assertAdmin, type AdminPrincipal } from "../auth/service";
import { invariant } from "../errors";
import { documentReferences } from "@/lib/document";
import {
  createSchema,
  draftSchema,
  kindSchema,
  publishSchema,
  redirectSchema,
  renameSchema,
  reorderSchema,
  uuid,
  type EntityKind,
} from "../validation";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type ContentNode = {
  id: string;
  kind: EntityKind;
  parentId: string | null;
  title: string;
  slug: string;
  description: string;
  position: number;
  deletedAt: Date | null;
  recycleEntryId: string | null;
};
type Node = ContentNode;
const tableFor = {
  subject: tables.subjects,
  chapter: tables.chapters,
  page: tables.pages,
};
async function graph(db: Pick<Database, "select">): Promise<Node[]> {
  const subjects = await db.select().from(tables.subjects);
  const chapters = await db.select().from(tables.chapters);
  const pages = await db.select().from(tables.pages);
  return [
    ...subjects.map((n) => ({
      ...n,
      kind: "subject" as const,
      parentId: null,
    })),
    ...chapters.map((n) => ({
      ...n,
      kind: "chapter" as const,
      parentId: n.subjectId,
    })),
    ...pages.map((n) => ({
      id: n.id,
      title: n.title,
      slug: n.slug,
      description: n.description,
      position: n.position,
      deletedAt: n.deletedAt,
      recycleEntryId: n.recycleEntryId,
      kind: "page" as const,
      parentId: n.chapterId,
    })),
  ];
}
function paths(nodes: Node[]) {
  const result = new Map<string, string>();
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    const parts: string[] = [];
    let current: Node | undefined = node;
    while (current && !current.deletedAt) {
      parts.unshift(current.slug);
      if (!current.parentId) {
        result.set(node.id, `/library/${parts.join("/")}`);
        break;
      }
      current = byId.get(current.parentId);
    }
  }
  return result;
}
function activeNode(nodes: Node[], id: string, kind: EntityKind) {
  const node = nodes.find((n) => n.id === id && n.kind === kind);
  invariant(node && paths(nodes).has(id), 404, "Content not found.");
  return node;
}
async function requireActivePage(db: Pick<Database, "select">, pageId: string) {
  const [page] = await db
    .select({
      id: tables.pages.id,
      pageSlug: tables.pages.slug,
      chapterSlug: tables.chapters.slug,
      subjectSlug: tables.subjects.slug,
    })
    .from(tables.pages)
    .innerJoin(tables.chapters, eq(tables.pages.chapterId, tables.chapters.id))
    .innerJoin(
      tables.subjects,
      eq(tables.chapters.subjectId, tables.subjects.id),
    )
    .where(
      and(
        eq(tables.pages.id, pageId),
        isNull(tables.pages.deletedAt),
        isNull(tables.chapters.deletedAt),
        isNull(tables.subjects.deletedAt),
      ),
    )
    .limit(1);
  invariant(page, 404, "Content not found.");
  return page;
}
async function lock(tx: Tx, mode: "share" | "update" = "update") {
  await tx.insert(tables.cmsState).values({ id: 1 }).onConflictDoNothing();
  await tx
    .select()
    .from(tables.cmsState)
    .where(eq(tables.cmsState.id, 1))
    .for(mode);
}
async function syncRedirects(
  tx: Tx,
  before: Map<string, string>,
  after: Map<string, string>,
) {
  const activePaths = new Set(after.values());
  const moves = new Map<string, string>();
  for (const [id, from] of before) {
    const to = after.get(id);
    if (to && to !== from) moves.set(from, to);
  }
  const existing = await tx.select().from(tables.urlRedirects);
  for (const redirect of existing) {
    if (activePaths.has(redirect.fromPath))
      await tx
        .delete(tables.urlRedirects)
        .where(eq(tables.urlRedirects.id, redirect.id));
    else if (moves.has(redirect.toPath))
      await tx
        .update(tables.urlRedirects)
        .set({ toPath: moves.get(redirect.toPath)!, updatedAt: new Date() })
        .where(eq(tables.urlRedirects.id, redirect.id));
  }
  for (const [fromPath, toPath] of moves) {
    if (!activePaths.has(fromPath))
      await tx
        .insert(tables.urlRedirects)
        .values({ fromPath, toPath })
        .onConflictDoUpdate({
          target: tables.urlRedirects.fromPath,
          set: { toPath, updatedAt: new Date() },
        });
  }
}

// No browser-facing entry point can construct this store without a verified session.
export function createAdminStore(db: Database, principal: AdminPrincipal) {
  assertAdmin(principal);
  const write = <T>(
    fn: (tx: Tx) => Promise<T>,
    mode: "share" | "update" = "update",
  ) =>
    db.transaction(async (tx) => {
      await lock(tx, mode);
      return fn(tx);
    });
  return {
    async dashboard() {
      const [nodes, drafts, published, media] = await Promise.all([
        graph(db),
        db
          .select({
            pageId: tables.pageDrafts.pageId,
            title: tables.pageDrafts.title,
            description: tables.pageDrafts.description,
            version: tables.pageDrafts.version,
            updatedAt: tables.pageDrafts.updatedAt,
          })
          .from(tables.pageDrafts),
        db
          .select({
            pageId: tables.publishedSnapshots.pageId,
            draftVersion: tables.publishedSnapshots.draftVersion,
            publishedAt: tables.publishedSnapshots.publishedAt,
          })
          .from(tables.publishedSnapshots)
          .where(eq(tables.publishedSnapshots.isCurrent, true)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(tables.mediaAssets)
          .where(
            and(
              isNull(tables.mediaAssets.deletedAt),
              eq(tables.mediaAssets.status, "ready"),
            ),
          ),
      ]);
      const live = paths(nodes);
      const publishedByPage = new Map(
        published.map((snapshot) => [snapshot.pageId, snapshot]),
      );
      const entries = drafts
        .filter((d) => live.has(d.pageId))
        .map((d) => {
          const current = publishedByPage.get(d.pageId);
          return {
            ...d,
            path: live.get(d.pageId)!,
            published: !!current,
            unpublishedChanges: !!current && current.draftVersion !== d.version,
            publishedAt: current?.publishedAt ?? null,
          };
        })
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      return {
        nodes,
        entries,
        stats: {
          subjects: nodes.filter((n) => n.kind === "subject" && live.has(n.id))
            .length,
          chapters: nodes.filter((n) => n.kind === "chapter" && live.has(n.id))
            .length,
          published: entries.filter((e) => e.published).length,
          drafts: entries.filter((e) => !e.published || e.unpublishedChanges)
            .length,
          media: media[0]?.count ?? 0,
        },
      };
    },
    async preview(pageId: string) {
      uuid.parse(pageId);
      const page = await requireActivePage(db, pageId);
      const [draft] = await db
        .select()
        .from(tables.pageDrafts)
        .where(eq(tables.pageDrafts.pageId, pageId));
      invariant(draft, 404, "Draft not found.");
      return {
        ...draft,
        id: pageId,
        path: `/library/${page.subjectSlug}/${page.chapterSlug}/${page.pageSlug}`,
        publishedAt: null,
        revision: draft.version,
      };
    },
    async move(kind: EntityKind, id: string, parentId: string) {
      kindSchema.parse(kind);
      uuid.parse(id);
      uuid.parse(parentId);
      invariant(kind !== "subject", 400, "Subjects have no parent.");
      return write(async (tx) => {
        const nodes = await graph(tx);
        const node = activeNode(nodes, id, kind);
        const before = paths(nodes);
        activeNode(nodes, parentId, kind === "chapter" ? "subject" : "chapter");
        if (node.parentId === parentId) return { id };
        const siblings = nodes.filter(
          (n) => n.parentId === parentId && before.has(n.id),
        );
        const position = Math.max(-1, ...siblings.map((n) => n.position)) + 1;
        const changes = { position, updatedAt: new Date() };
        if (kind === "chapter")
          await tx
            .update(tables.chapters)
            .set({ ...changes, subjectId: parentId })
            .where(eq(tables.chapters.id, id));
        if (kind === "page")
          await tx
            .update(tables.pages)
            .set({ ...changes, chapterId: parentId })
            .where(eq(tables.pages.id, id));
        await syncRedirects(tx, before, paths(await graph(tx)));
        return { id };
      });
    },
    async purge(entryId: string, confirmation: string) {
      uuid.parse(entryId);
      return write(async (tx) => {
        const [entry] = await tx
          .select()
          .from(tables.recycleEntries)
          .where(
            and(
              eq(tables.recycleEntries.id, entryId),
              isNull(tables.recycleEntries.restoredAt),
            ),
          );
        invariant(entry, 404, "Recycle entry not found.");
        invariant(
          confirmation === entry.entityId,
          400,
          "Type the root content ID to confirm permanent deletion.",
        );
        const nodes = await graph(tx);
        const ids = new Set([entry.entityId]);
        for (let depth = 0; depth < 4; depth++)
          for (const n of nodes)
            if (n.parentId && ids.has(n.parentId)) ids.add(n.id);
        const selected = nodes.filter((n) => ids.has(n.id));
        invariant(
          selected.length &&
            selected.every((n) => n.deletedAt && n.recycleEntryId === entryId),
          409,
          "Permanently delete independently recycled descendants first.",
        );
        const pageIds = selected
          .filter((n) => n.kind === "page")
          .map((n) => n.id);
        if (pageIds.length) {
          const snapshots = await tx
            .select({ id: tables.publishedSnapshots.id })
            .from(tables.publishedSnapshots)
            .where(inArray(tables.publishedSnapshots.pageId, pageIds));
          const snapshotIds = snapshots.map((s) => s.id);
          const incoming = await tx
            .select()
            .from(tables.internalLinks)
            .where(inArray(tables.internalLinks.targetPageId, pageIds));
          invariant(
            incoming.every((link) => snapshotIds.includes(link.snapshotId)),
            409,
            "Other published snapshots still link to this content.",
          );
          for (const draft of await tx.select().from(tables.pageDrafts))
            if (!pageIds.includes(draft.pageId))
              invariant(
                !documentReferences(draft.document).pages.some((id) =>
                  pageIds.includes(id),
                ),
                409,
                "Another private draft still links to this content.",
              );
          if (snapshotIds.length) {
            await tx
              .delete(tables.internalLinks)
              .where(inArray(tables.internalLinks.snapshotId, snapshotIds));
            await tx
              .delete(tables.snapshotMedia)
              .where(inArray(tables.snapshotMedia.snapshotId, snapshotIds));
            await tx
              .delete(tables.publishedSnapshots)
              .where(inArray(tables.publishedSnapshots.id, snapshotIds));
          }
          await tx
            .delete(tables.pageDrafts)
            .where(inArray(tables.pageDrafts.pageId, pageIds));
        }
        const allPaths = paths(nodes.map((n) => ({ ...n, deletedAt: null })));
        const removedPaths = selected
          .map((n) => allPaths.get(n.id))
          .filter((p): p is string => !!p);
        for (const redirect of await tx.select().from(tables.urlRedirects))
          if (
            removedPaths.includes(redirect.fromPath) ||
            removedPaths.includes(redirect.toPath)
          )
            await tx
              .delete(tables.urlRedirects)
              .where(eq(tables.urlRedirects.id, redirect.id));
        for (const kind of ["page", "chapter", "subject"] as const) {
          const selectedIds = selected
            .filter((n) => n.kind === kind)
            .map((n) => n.id);
          const table = tableFor[kind];
          if (selectedIds.length)
            await tx.delete(table).where(inArray(table.id, selectedIds));
        }
        await tx
          .delete(tables.recycleEntries)
          .where(inArray(tables.recycleEntries.entityId, [...ids]));
        return { deleted: [...ids].length };
      });
    },
    async hierarchy() {
      return graph(db);
    },
    async create(input: z.input<typeof createSchema>) {
      const data = createSchema.parse(input);
      return write(async (tx) => {
        const nodes = await graph(tx);
        const before = paths(nodes);
        if (data.parentId)
          activeNode(
            nodes,
            data.parentId,
            data.kind === "chapter" ? "subject" : "chapter",
          );
        const values = {
          title: data.title,
          slug: data.slug,
          description: data.description,
          position: data.position,
        };
        let created: { id: string };
        switch (data.kind) {
          case "subject":
            [created] = await tx
              .insert(tables.subjects)
              .values(values)
              .returning();
            break;
          case "chapter":
            [created] = await tx
              .insert(tables.chapters)
              .values({ ...values, subjectId: data.parentId! })
              .returning();
            break;
          case "page":
            [created] = await tx
              .insert(tables.pages)
              .values({ ...values, chapterId: data.parentId! })
              .returning();
            await tx.insert(tables.pageDrafts).values({
              pageId: created.id,
              title: data.title,
              description: data.description,
              document: { version: 1, blocks: [] },
            });
            break;
        }
        await syncRedirects(tx, before, paths(await graph(tx)));
        return { id: created.id };
      });
    },
    async rename(
      kind: EntityKind,
      id: string,
      input: z.input<typeof renameSchema>,
    ) {
      kindSchema.parse(kind);
      uuid.parse(id);
      const changes = renameSchema.parse(input);
      return write(async (tx) => {
        const nodes = await graph(tx);
        activeNode(nodes, id, kind);
        const before = paths(nodes);
        const table = tableFor[kind];
        await tx
          .update(table)
          .set({ ...changes, updatedAt: new Date() })
          .where(eq(table.id, id));
        if (
          kind === "page" &&
          (changes.title !== undefined || changes.description !== undefined)
        ) {
          const [currentDraft] = await tx
            .select()
            .from(tables.pageDrafts)
            .where(eq(tables.pageDrafts.pageId, id));
          const changedTitle =
            changes.title !== undefined &&
            changes.title !== currentDraft?.title;
          const changedDescription =
            changes.description !== undefined &&
            changes.description !== currentDraft?.description;
          if (changedTitle || changedDescription)
            await tx
              .update(tables.pageDrafts)
              .set({
                ...(!changedTitle ? {} : { title: changes.title }),
                ...(!changedDescription
                  ? {}
                  : { description: changes.description }),
                version: sql`${tables.pageDrafts.version} + 1`,
                updatedAt: new Date(),
              })
              .where(eq(tables.pageDrafts.pageId, id));
        }
        await syncRedirects(tx, before, paths(await graph(tx)));
        return { id };
      });
    },
    async reorder(input: z.input<typeof reorderSchema>) {
      const data = reorderSchema.parse(input);
      invariant(
        data.kind === "subject" ? !data.parentId : !!data.parentId,
        400,
        "Invalid parent.",
      );
      return write(async (tx) => {
        const nodes = await graph(tx);
        const live = paths(nodes);
        if (data.parentId)
          activeNode(
            nodes,
            data.parentId,
            data.kind === "chapter" ? "subject" : "chapter",
          );
        const siblings = nodes.filter(
          (n) =>
            n.kind === data.kind &&
            n.parentId === (data.parentId ?? null) &&
            live.has(n.id),
        );
        invariant(
          siblings.length === data.ids.length &&
            siblings.every((s) => data.ids.includes(s.id)),
          409,
          "Supply every active sibling exactly once.",
        );
        const table = tableFor[data.kind];
        for (const [position, id] of data.ids.entries())
          await tx
            .update(table)
            .set({ position, updatedAt: new Date() })
            .where(eq(table.id, id));
        return { ids: data.ids };
      });
    },
    async recycle(kind: EntityKind, id: string) {
      kindSchema.parse(kind);
      uuid.parse(id);
      return write(async (tx) => {
        const nodes = await graph(tx);
        activeNode(nodes, id, kind);
        const live = paths(nodes);
        const selected = new Set([id]);
        for (let depth = 0; depth < 3; depth++)
          for (const node of nodes)
            if (
              node.parentId &&
              selected.has(node.parentId) &&
              live.has(node.id)
            )
              selected.add(node.id);
        const [entry] = await tx
          .insert(tables.recycleEntries)
          .values({ kind, entityId: id })
          .returning();
        const now = new Date();
        for (const nodeKind of ["subject", "chapter", "page"] as const) {
          const ids = nodes
            .filter((n) => n.kind === nodeKind && selected.has(n.id))
            .map((n) => n.id);
          const table = tableFor[nodeKind];
          if (ids.length)
            await tx
              .update(table)
              .set({ deletedAt: now, recycleEntryId: entry.id, updatedAt: now })
              .where(inArray(table.id, ids));
        }
        return { recycleEntryId: entry.id };
      });
    },
    async recycleBin() {
      return db
        .select()
        .from(tables.recycleEntries)
        .where(isNull(tables.recycleEntries.restoredAt));
    },
    async restore(entryId: string) {
      uuid.parse(entryId);
      return write(async (tx) => {
        const [entry] = await tx
          .select()
          .from(tables.recycleEntries)
          .where(
            and(
              eq(tables.recycleEntries.id, entryId),
              isNull(tables.recycleEntries.restoredAt),
            ),
          );
        invariant(entry, 404, "Recycle entry not found.");
        const nodes = await graph(tx);
        const before = paths(nodes);
        const root = nodes.find(
          (n) => n.id === entry.entityId && n.recycleEntryId === entryId,
        );
        invariant(root, 409, "Recycle entry is no longer restorable.");
        invariant(
          !root.parentId || before.has(root.parentId),
          409,
          "Restore the parent first.",
        );
        const now = new Date();
        for (const nodeKind of ["subject", "chapter", "page"] as const) {
          const table = tableFor[nodeKind];
          await tx
            .update(table)
            .set({ deletedAt: null, recycleEntryId: null, updatedAt: now })
            .where(eq(table.recycleEntryId, entryId));
        }
        await tx
          .update(tables.recycleEntries)
          .set({ restoredAt: now })
          .where(eq(tables.recycleEntries.id, entryId));
        await syncRedirects(tx, before, paths(await graph(tx)));
        return { id: root.id };
      });
    },
    async draft(pageId: string) {
      uuid.parse(pageId);
      await requireActivePage(db, pageId);
      const [draft] = await db
        .select()
        .from(tables.pageDrafts)
        .where(eq(tables.pageDrafts.pageId, pageId));
      return draft ?? null;
    },
    async autosave(pageId: string, input: z.input<typeof draftSchema>) {
      uuid.parse(pageId);
      const data = draftSchema.parse(input);
      // Shared hierarchy fencing lets unrelated autosaves overlap. The draft's
      // expectedVersion condition arbitrates writes to the same page; hierarchy,
      // publication, and media deletion retain exclusive fencing.
      return write(async (tx) => {
        await requireActivePage(tx, pageId);
        const [saved] = await tx
          .update(tables.pageDrafts)
          .set({
            title: data.title,
            description: data.description,
            document: data.document,
            version: data.expectedVersion + 1,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(tables.pageDrafts.pageId, pageId),
              eq(tables.pageDrafts.version, data.expectedVersion),
            ),
          )
          .returning({
            version: tables.pageDrafts.version,
            updatedAt: tables.pageDrafts.updatedAt,
          });
        invariant(saved, 409, "Draft changed. Reload before saving.");
        return saved;
      }, "share");
    },
    async publish(pageId: string, input: z.input<typeof publishSchema>) {
      uuid.parse(pageId);
      const data = publishSchema.parse(input);
      return write(async (tx) => {
        const nodes = await graph(tx);
        activeNode(nodes, pageId, "page");
        const live = paths(nodes);
        const [draft] = await tx
          .select()
          .from(tables.pageDrafts)
          .where(eq(tables.pageDrafts.pageId, pageId));
        invariant(
          draft && draft.version === data.expectedVersion,
          409,
          "Draft changed. Reload before publishing.",
        );
        const validated = draftSchema.parse({
          ...{
            title: draft.title,
            description: draft.description,
            document: draft.document,
          },
          expectedVersion: draft.version,
        });
        const references = documentReferences(validated.document);
        const links = [...new Set(references.pages)];
        const pageIds = new Set(
          nodes.filter((node) => node.kind === "page").map((node) => node.id),
        );
        invariant(
          links.every((target) => live.has(target) && pageIds.has(target)),
          409,
          "An internal link target is unavailable.",
        );
        const externalLinks = links.filter((target) => target !== pageId);
        if (externalLinks.length) {
          const published = await tx
            .select({ pageId: tables.publishedSnapshots.pageId })
            .from(tables.publishedSnapshots)
            .where(
              and(
                inArray(tables.publishedSnapshots.pageId, externalLinks),
                eq(tables.publishedSnapshots.isCurrent, true),
              ),
            );
          const publishedIds = new Set(
            published.map((snapshot) => snapshot.pageId),
          );
          invariant(
            externalLinks.every((target) => publishedIds.has(target)),
            409,
            "Publish internal link targets first.",
          );
        }
        const assets = [...new Set(references.assets)];
        if (assets.length) {
          const ready = await tx
            .select({
              id: tables.mediaAssets.id,
              providerId: tables.mediaAssets.providerId,
            })
            .from(tables.mediaAssets)
            .where(
              and(
                inArray(tables.mediaAssets.id, assets),
                eq(tables.mediaAssets.status, "ready"),
                isNull(tables.mediaAssets.deletedAt),
              ),
            );
          const readyIds = new Set(
            ready.filter((asset) => asset.providerId).map((asset) => asset.id),
          );
          invariant(
            assets.every((assetId) => readyIds.has(assetId)),
            409,
            "A media asset is not ready.",
          );
        }
        const [latest] = await tx
          .select({ revision: max(tables.publishedSnapshots.revision) })
          .from(tables.publishedSnapshots)
          .where(eq(tables.publishedSnapshots.pageId, pageId));
        await tx
          .update(tables.publishedSnapshots)
          .set({ isCurrent: false })
          .where(
            and(
              eq(tables.publishedSnapshots.pageId, pageId),
              eq(tables.publishedSnapshots.isCurrent, true),
            ),
          );
        const [snapshot] = await tx
          .insert(tables.publishedSnapshots)
          .values({
            pageId,
            revision: (latest.revision ?? 0) + 1,
            draftVersion: draft.version,
            title: validated.title,
            description: validated.description,
            document: validated.document,
          })
          .returning({
            id: tables.publishedSnapshots.id,
            revision: tables.publishedSnapshots.revision,
            publishedAt: tables.publishedSnapshots.publishedAt,
          });
        if (links.length)
          await tx.insert(tables.internalLinks).values(
            links.map((targetPageId) => ({
              snapshotId: snapshot.id,
              targetPageId,
            })),
          );
        if (assets.length)
          await tx
            .insert(tables.snapshotMedia)
            .values(
              assets.map((mediaId) => ({ snapshotId: snapshot.id, mediaId })),
            );
        return snapshot;
      });
    },
    async unpublish(pageId: string) {
      uuid.parse(pageId);
      return write(async (tx) => {
        activeNode(await graph(tx), pageId, "page");
        await tx
          .update(tables.publishedSnapshots)
          .set({ isCurrent: false })
          .where(eq(tables.publishedSnapshots.pageId, pageId));
        return { id: pageId };
      });
    },
    async redirects() {
      return db.select().from(tables.urlRedirects);
    },
    async setRedirect(input: z.input<typeof redirectSchema>) {
      const data = redirectSchema.parse(input);
      return write(async (tx) => {
        const live = new Set(paths(await graph(tx)).values());
        invariant(
          !live.has(data.fromPath),
          409,
          "A redirect cannot replace an active content path.",
        );
        invariant(
          live.has(data.toPath),
          409,
          "Redirect destination must be a canonical content path.",
        );
        const [redirect] = await tx
          .insert(tables.urlRedirects)
          .values(data)
          .onConflictDoUpdate({
            target: tables.urlRedirects.fromPath,
            set: { toPath: data.toPath, updatedAt: new Date() },
          })
          .returning();
        return redirect;
      });
    },
    async removeRedirect(id: string) {
      uuid.parse(id);
      return write(async (tx) => {
        const deleted = await tx
          .delete(tables.urlRedirects)
          .where(eq(tables.urlRedirects.id, id))
          .returning({ id: tables.urlRedirects.id });
        invariant(deleted.length, 404, "Redirect not found.");
        return { id };
      });
    },
  };
}
