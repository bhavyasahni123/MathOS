import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { requireAdminPage } from "@/server/auth/page-guard";
export const metadata = { title: "Admin dashboard" };
export default async function AdminPage() {
  await requireAdminPage();
  return <AdminDashboard section="overview" />;
}
