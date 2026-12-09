// Auth gate + shared nav for every real admin screen (dashboard, quizzes,
// attempts, etc). /admin/login is a sibling of this (protected) group, not
// a child of it, so it never passes through here and never needs an
// exemption — see app/admin/layout.tsx for the history of why that matters.
import { redirect } from "next/navigation";
import { requireAdminFromCookies } from "@/lib/auth";
import AdminNav from "../components/AdminNav";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAdmin } = await requireAdminFromCookies();
  if (!isAdmin) {
    redirect("/admin/login");
  }

  return (
    <div className="admin-shell">
      <AdminNav />
      <main className="admin-main">{children}</main>
    </div>
  );
}
