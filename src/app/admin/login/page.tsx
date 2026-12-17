import { AdminLogin } from "@/components/admin/AdminLogin";
import { adminSetupIssues } from "@/server/env";
import Link from "next/link";
import { ArrowLeft, LockKeyhole } from "lucide-react";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};
export default function AdminLoginPage() {
  const issues = adminSetupIssues();
  return (
    <main id="main" className="admin-login-page">
      <section className="admin-login-card" aria-labelledby="admin-login-title">
        <div className="admin-login-mark" aria-hidden="true">
          <LockKeyhole size={20} strokeWidth={1.5} />
        </div>
        <span className="admin-login-eyebrow">MATH/OS / AUTHOR WORKSPACE</span>
        <h1 id="admin-login-title">Welcome back.</h1>
        <p className="admin-login-description">
          Sign in to write, organize, and publish your notes.
        </p>
        {issues.length > 0 && (
          <p className="admin-login-unavailable" role="status">
            Sign-in is temporarily unavailable.
          </p>
        )}
        <AdminLogin disabled={issues.length > 0} />
        <div className="admin-login-bottom">
          <Link href="/library">
            <ArrowLeft size={13} />
            Back to the library
          </Link>
          <span>Private access</span>
        </div>
      </section>
    </main>
  );
}
