import "server-only";
import { randomUUID } from "node:crypto";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "./db";
import { mediaAssets, cmsState, snapshotMedia, pageDrafts } from "./db/schema";
import { assertAdmin, type AdminPrincipal } from "./auth/service";
import { ConfigurationError, invariant } from "./errors";
import { documentReferences } from "@/lib/document";
import { uuid } from "./validation";
import { publishedRows } from "./content/public";
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
export function mediaConfigured() {
  return !!(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );
}
function provider() {
  if (!mediaConfigured())
    throw new ConfigurationError(
      "CLOUDINARY_NOT_CONFIGURED",
      "Image uploads are unavailable until Cloudinary is configured on the server.",
    );
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloudinary;
}
export function validateImage(bytes: Buffer, mime: string) {
  invariant(
    bytes.length > 0 && bytes.length <= MAX_UPLOAD_BYTES,
    413,
    "Image must be at most 3 MiB.",
  );
  const type = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ? "image/png"
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      ? "image/jpeg"
      : bytes.subarray(0, 4).toString() === "RIFF" &&
          bytes.subarray(8, 12).toString() === "WEBP"
        ? "image/webp"
        : null;
  invariant(
    type && type === mime,
    415,
    "Only genuine PNG, JPEG, and WebP files are allowed. SVG and remote URLs are not accepted.",
  );
}
export function createMediaStore(db: Database, principal: AdminPrincipal) {
  assertAdmin(principal);
  return {
    async list() {
      return {
        configured: mediaConfigured(),
        assets: await db
          .select()
          .from(mediaAssets)
          .where(
            and(isNull(mediaAssets.deletedAt), eq(mediaAssets.status, "ready")),
          ),
      };
    },
    async upload(bytes: Buffer, mime: string, name: string) {
      validateImage(bytes, mime);
      const id = randomUUID();
      const service = provider();
      const result = await new Promise<UploadApiResponse>((resolve, reject) => {
        const stream = service.uploader.upload_stream(
          {
            public_id: `mathos/${id}`,
            resource_type: "image",
            type: "authenticated",
            allowed_formats: ["jpg", "png", "webp"],
            overwrite: false,
            timeout: 20000,
          },
          (error, result) =>
            error || !result
              ? reject(new Error("Cloudinary upload failed."))
              : resolve(result),
        );
        stream.end(bytes);
      });
      try {
        const [asset] = await db
          .insert(mediaAssets)
          .values({
            id,
            providerId: result.public_id,
            status: "ready",
            width: result.width,
            height: result.height,
            bytes: result.bytes,
            alt: name.slice(0, 200),
          })
          .returning();
        return asset;
      } catch (error) {
        await service.uploader
          .destroy(result.public_id, {
            resource_type: "image",
            type: "authenticated",
          })
          .catch(() => {});
        throw error;
      }
    },
    async remove(id: string) {
      uuid.parse(id);
      return db.transaction(async (tx) => {
        await tx.insert(cmsState).values({ id: 1 }).onConflictDoNothing();
        await tx
          .select()
          .from(cmsState)
          .where(eq(cmsState.id, 1))
          .for("update");
        const [asset] = await tx
          .select()
          .from(mediaAssets)
          .where(and(eq(mediaAssets.id, id), isNull(mediaAssets.deletedAt)));
        invariant(asset?.providerId, 404, "Asset not found.");
        invariant(
          !(
            await tx
              .select()
              .from(snapshotMedia)
              .where(eq(snapshotMedia.mediaId, id))
          ).length,
          409,
          "A published snapshot references this image.",
        );
        for (const draft of await tx.select().from(pageDrafts))
          invariant(
            !documentReferences(draft.document).assets.includes(id),
            409,
            "A private draft references this image.",
          );
        await provider().uploader.destroy(asset.providerId, {
          resource_type: "image",
          type: "authenticated",
          invalidate: true,
        });
        await tx
          .update(mediaAssets)
          .set({ deletedAt: new Date(), updatedAt: new Date() })
          .where(eq(mediaAssets.id, id));
        return { id };
      });
    },
  };
}
export async function mediaDelivery(db: Database, id: string, admin: boolean) {
  uuid.parse(id);
  if (!admin) {
    const current = new Set(
      (await publishedRows(db, { metadataOnly: true })).map(
        (p) => p.snapshotId,
      ),
    );
    const refs = await db
      .select()
      .from(snapshotMedia)
      .where(eq(snapshotMedia.mediaId, id));
    invariant(
      refs.some((ref) => current.has(ref.snapshotId)),
      404,
      "Image not found.",
    );
  }
  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.id, id),
        isNull(mediaAssets.deletedAt),
        eq(mediaAssets.status, "ready"),
      ),
    );
  invariant(asset?.providerId, 404, "Image not found.");
  return provider().url(asset.providerId, {
    resource_type: "image",
    type: "authenticated",
    secure: true,
    sign_url: true,
  });
}
