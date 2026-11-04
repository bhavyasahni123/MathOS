import { AdminLogin } from "@/components/admin/AdminLogin";
import { adminSetupIssues } from "@/server/env";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};
export default function AdminLoginPage() {
  const issues = adminSetupIssues();
  return (
    <main id="main" className="index-page light-grid grid-surface">
      <div className="index-heading">
        <span className="type-label">[ PRIVATE / SINGLE AUTHOR ]</span>
        <h1 className="type-page-title">Admin sign in.</h1>
        {issues.length > 0 && (
          <p className="type-small" role="status">
            Sign-in is temporarily unavailable.
          </p>
        )}
        <AdminLogin disabled={issues.length > 0} />
      </div>
    </main>
  );
}
