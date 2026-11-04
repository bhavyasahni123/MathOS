import { redirect } from "next/navigation";
import { requireAdminPage } from "@/server/auth/page-guard";
export default async function EditorEntry() {
  await requireAdminPage();
  redirect("/admin/content");
}
