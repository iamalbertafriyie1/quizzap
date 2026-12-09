// Next.js 16's "proxy" convention file (formerly middleware.ts /
// `middleware`). Currently a no-op: the old x-pathname-header workaround
// this file used to provide was needed so app/admin/layout.tsx could tell
// /admin/login apart from the rest of /admin/*. That whole mechanism is
// gone now that the auth gate lives in app/admin/(protected)/layout.tsx —
// a route group /admin/login is structurally outside of — so nothing
// needs to inspect the request path anymore.
//
// Kept as a real (root-level) proxy file rather than deleted, since
// Next.js 16 requires this exact file/export name for any proxy behavior
// a future change might want to add.
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: "/admin/:path*",
};
