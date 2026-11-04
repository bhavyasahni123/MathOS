import { notFound } from "next/navigation";
import { getDb } from "@/server/db";
import { requireAdminPage } from "@/server/auth/page-guard";
import { createAdminStore } from "@/server/content/admin";
import { uuid } from "@/server/validation";
import { EditorWorkspace } from "@/components/admin/EditorWorkspace";
export default async function EditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const principal = await requireAdminPage();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const draft = await createAdminStore(getDb(), principal).draft(id);
  if (!draft) notFound();
  return (
    <EditorWorkspace
      key={id}
      initial={{ ...draft, updatedAt: draft.updatedAt.toISOString() }}
    />
  );
}
