import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { getDb, closeDb, type Database } from "../src/server/db";
import {
  subjects,
  chapters,
  pages,
  pageDrafts,
  publishedSnapshots,
} from "../src/server/db/schema";
import { createPublicStore } from "../src/server/content/public";
import { reportServerFailure } from "../src/server/errors";

class VerificationRollback extends Error {}
async function main() {
  const db = getDb();
  await db.execute(sql`select 1`);
  console.log("PASS: application connection reaches Postgres.");
  const id = randomUUID();
  try {
    await db.transaction(async (tx) => {
      const [subject] = await tx
        .insert(subjects)
        .values({
          id,
          slug: `neon-check-${id}`,
          title: "Neon connection verification",
        })
        .returning();
      const [chapter] = await tx
        .insert(chapters)
        .values({
          subjectId: subject.id,
          slug: "verification",
          title: "Verification",
        })
        .returning();
      const [page] = await tx
        .insert(pages)
        .values({
          chapterId: chapter.id,
          slug: "verification",
          title: "Private verification",
        })
        .returning();
      const document = {
        version: 1 as const,
        blocks: [
          {
            id: randomUUID(),
            type: "paragraph" as const,
            text: "Transaction-scoped verification.",
          },
        ],
      };
      await tx
        .insert(pageDrafts)
        .values({ pageId: page.id, title: "Private verification", document });
      // The transaction implements the same Drizzle PostgreSQL query interface.
      const publicStore = createPublicStore(tx as unknown as Database);
      if (await publicStore.pageById(page.id))
        throw new Error("Draft isolation verification failed.");
      console.log(
        "PASS: an unpublished private draft is absent from public queries.",
      );
      await tx.insert(publishedSnapshots).values({
        pageId: page.id,
        title: "Published verification",
        description: "",
        document,
        revision: 1,
        draftVersion: 1,
      });
      await tx
        .update(pageDrafts)
        .set({ title: "Unpublished next title", version: 2 })
        .where(eq(pageDrafts.pageId, page.id));
      const published = await publicStore.pageById(page.id);
      if (
        published?.title !== "Published verification" ||
        published.revision !== 1
      )
        throw new Error("Published snapshot verification failed.");
      console.log(
        "PASS: published snapshots remain isolated from later draft changes.",
      );
      throw new VerificationRollback();
    });
  } catch (error) {
    if (!(error instanceof VerificationRollback)) throw error;
  }
  if (
    (
      await db
        .select({ id: subjects.id })
        .from(subjects)
        .where(eq(subjects.id, id))
    ).length
  )
    throw new Error("Verification rollback failed.");
  console.log(
    "PASS: verification writes rolled back; existing content was not changed.",
  );
}
main()
  .catch((error) => {
    reportServerFailure(error, "Postgres verification");
    process.exitCode = 1;
  })
  .finally(closeDb);
