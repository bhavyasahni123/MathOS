import type { ReactNode } from "react";
import { requireAdminPage } from "@/server/auth/page-guard";
import { AdminFrame } from "@/components/admin/AdminFrame";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default async function ProtectedAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireAdminPage();
  return <AdminFrame>{children}</AdminFrame>;
}
