"use client";

// Simple email/password login form against Appwrite Auth. The only
// /admin route that doesn't require a session.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      // The server creates the Appwrite session and sets our own
      // first-party, httpOnly cookie on this domain — see
      // app/api/admin/login/route.ts for why this replaced a direct,
      // client-side Account.createEmailPasswordSession() call.
      const res = await fetch("/api/admin/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Invalid email or password.");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-centered">
      <div className="container" style={{ maxWidth: 360 }}>
        <form onSubmit={handleSubmit} className="card">
          <h1>Admin login</h1>
          {error && (
            <p role="alert" style={{ color: "var(--color-error-600)" }}>
              {error}
            </p>
          )}
          <label className="field">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
            />
          </label>
          <label className="field">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </label>
          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={submitting}
          >
            {submitting ? "Logging in…" : "Log in"}
          </button>
          <p className="home-footer-link">
            <Link href="/">← Back to home</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
