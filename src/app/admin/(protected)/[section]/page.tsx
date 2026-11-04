import { notFound } from "next/navigation";
import { requireAdminPage } from "@/server/auth/page-guard";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
export default async function AdminSection({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  await requireAdminPage();
  const { section } = await params;
  if (
    ![
      "content",
      "drafts",
      "published",
      "media",
      "recycle",
      "settings",
    ].includes(section)
  )
    notFound();
  return <AdminDashboard section={section} />;
}
