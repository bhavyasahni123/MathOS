import "server-only";
import { unstable_cache, revalidateTag, revalidatePath } from "next/cache";
import { getDb } from "../db";
import { createPublicStore, publishedRows } from "./public";
import { uuid, pathSchema } from "../validation";
import { createHash } from "node:crypto";
import { applicationConnectionValue } from "../db/connection-options";

export const PUBLISHED_TAG = "mathos-published-v1";
const connection = applicationConnectionValue();
const target = connection ? new URL(connection) : null;
// Preview and production databases must never share cached publication data.
// Credentials are deliberately excluded from cache keys and logs.
const namespace = createHash("sha256")
  .update(
    JSON.stringify([
      target?.hostname,
      target?.pathname,
      target?.username,
      process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    ]),
  )
  .digest("hex");
const options = { tags: [PUBLISHED_TAG], revalidate: 300 };
const directory = unstable_cache(
  async () => publishedRows(getDb(), { metadataOnly: true }),
  ["published-directory-v1", namespace],
  options,
);
const library = unstable_cache(
  async () => createPublicStore(getDb(), directory).library(),
  ["published-library-v1", namespace],
  options,
);
const page = unstable_cache(
  async (id: string) => createPublicStore(getDb()).pageById(id),
  ["published-page-v1", namespace],
  options,
);
const resolve = unstable_cache(
  async (path: string) => createPublicStore(getDb(), directory).resolve(path),
  ["published-path-v1", namespace],
  options,
);

// Only publication projections enter the cache. Admin, draft and media
// authorization paths continue to query the database directly.
export const publishedContent = {
  library,
  pageById(id: string) {
    return page(uuid.parse(id));
  },
  resolve(path: string) {
    return resolve(pathSchema.parse(path));
  },
};
export function invalidatePublishedContent() {
  // No stale-while-revalidate after unpublish/delete: block the next read.
  revalidateTag(PUBLISHED_TAG, { expire: 0 });
  revalidatePath("/", "page");
  revalidatePath("/library", "layout");
  revalidatePath("/notes", "layout");
}
