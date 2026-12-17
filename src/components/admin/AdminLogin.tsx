"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
export function AdminLogin({ disabled = false }: { disabled?: boolean }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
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
    <form onSubmit={submit} className="admin-login-form" aria-busy={busy}>
      <div className="admin-login-label">
        <label htmlFor="admin-password">Admin password</label>
        <span>Owner access</span>
      </div>
      <div className="admin-login-input">
        <input
          id="admin-password"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          required
          disabled={disabled || busy}
          placeholder="Enter your password"
          aria-describedby={message ? "admin-login-message" : undefined}
        />
        <button
          type="button"
          className="password-visibility"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          disabled={disabled || busy}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      <p
        id="admin-login-message"
        className="admin-login-message"
        role="status"
        aria-live="polite"
      >
        {message}
      </p>
      <button
        type="submit"
        className="admin-login-submit"
        disabled={disabled || busy}
      >
        <span>{busy ? "Signing in..." : "Sign in"}</span>
        <ArrowRight size={16} />
      </button>
    </form>
  );
}
