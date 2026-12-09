"use client";

// Shared sidebar/topbar navigation across all admin pages.

import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AdminNav() {
  const router = useRouter();

  async function handleLogout() {
    try {
      // Clears our own first-party cookie — see app/api/admin/login/route.ts.
      await fetch("/api/admin/login", {
        method: "DELETE",
        credentials: "include",
      });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  return (
    <nav className="admin-nav">
      <Link href="/admin">Dashboard</Link>
      <span className="admin-nav-sep">|</span>
      <Link href="/admin/quizzes">Quizzes</Link>
      <div className="admin-nav-right">
        <Link href="/" target="_blank" rel="noreferrer">
          View site ↗
        </Link>
        <span className="admin-nav-sep">|</span>
        <button
          type="button"
          className="admin-nav-logout"
          onClick={handleLogout}
        >
          Log out
        </button>
      </div>
    </nav>
  );
}
