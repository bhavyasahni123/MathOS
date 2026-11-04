"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function AdminLogout() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try {
      const session = await fetch("/api/admin/auth/session", {
        cache: "no-store",
      });
      if (session.status === 401) {
        router.replace("/admin/login");
        router.refresh();
        return;
      }
      if (!session.ok) throw new Error();
      const { csrfToken } = await session.json();
      const response = await fetch("/api/admin/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: "{}",
      });
      if (!response.ok) throw new Error();
      router.replace("/admin/login");
      router.refresh();
    } catch {
      setMessage("Unable to sign out. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p className="type-body" role="status">
        {message}
      </p>
      <button
        className="brutalist-button type-button"
        disabled={busy}
        onClick={logout}
      >
        {busy ? "SIGNING OUT…" : "SIGN OUT"}
      </button>
    </>
  );
}
