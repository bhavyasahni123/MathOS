import { getDb } from "@/server/db";
import { createPublicStore } from "@/server/content/public";
export const dynamic = "force-dynamic";
import { SubjectIndex } from "@/components/library/SubjectIndex";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
export const metadata = { title: "The archive" };
export default async function Library() {
  const subjects = await createPublicStore(getDb()).library();
  return (
    <main id="main" className="index-page light-grid grid-surface">
      <Breadcrumbs items={[{ title: "Library" }]} />
      <div className="index-heading">
        <span className="type-label">[ DIRECTORY / 001 ]</span>
        <h1 className="type-page-title">THE ARCHIVE.</h1>
        <p className="type-subtitle">
          Four disciplines. One connected system. Choose a starting point.
        </p>
        {subjects.length === 0 && (
          <p className="demo-notice">No notes have been published yet.</p>
        )}
      </div>
      <SubjectIndex
        items={subjects.map((s) => ({ ...s, href: `/library/${s.slug}` }))}
      />
    </main>
  );
}
