// Plain pass-through layout for everything under /admin, including
// /admin/login. Carries NO auth logic and NO navigation — both of those
// now live one level down, in app/admin/(protected)/layout.tsx, which only
// wraps the routes that actually need a session.
//
// This replaces the previous single admin/layout.tsx, which gated every
// /admin/* route including /admin/login itself, and worked around that by
// comparing a proxy-stamped x-pathname header against the literal string
// "/admin/login" to skip the gate there. That comparison was one Next.js
// internal request shape away from silently failing (any req where the
// header didn't come through exactly as expected would make the layout
// treat /admin/login as a protected route, redirect to /admin/login,
// immediately re-run this same layout, and redirect again — a true
// infinite loop, with no alternation between two URLs to give it away in
// a request log). A (protected) route group makes that whole class of bug
// structurally impossible: /admin/login is a sibling of (protected), not
// a child of it, so there is no pathname check for anything to get wrong.
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
