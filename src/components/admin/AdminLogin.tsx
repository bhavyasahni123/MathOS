"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
export function AdminLogin({ disabled = false }: { disabled?: boolean }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || busy) return;
    const form = event.currentTarget;
    const password = String(new FormData(form).get("password") ?? "");
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) setMessage(result.error ?? "Sign in failed.");
      else {
        form.reset();
        router.replace("/admin");
        router.refresh();
      }
    } catch {
      setMessage("Unable to connect. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <p className="type-body">
        <label htmlFor="admin-password">Admin password</label>
      </p>
      <p>
        <input
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={disabled || busy}
          className="nav-button type-body"
        />
      </p>
      <p className="type-body" role="status">
        {message}
      </p>
      <button
        className="brutalist-button type-button"
        disabled={disabled || busy}
      >
        {busy ? "SIGNING IN…" : "SIGN IN"}
      </button>
    </form>
  );
}
