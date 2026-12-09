// Helpers for checking whether the current request/session belongs to an
// `admin`-labelled Appwrite user. Used by app/admin/layout.tsx (a Server
// Component, no Request object) and every app/api/admin/* route handler
// (which does have one), so admin-gating logic lives in one place and both
// call sites share the same validation.
//
// How it works: the Appwrite web SDK (lib/appwrite/client.ts), when it logs
// the admin in via Account.createEmailPasswordSession, gets back a session
// cookie set by the Appwrite API itself (named `a_session_<project id>`,
// base64-encoded). We read that cookie — never trusting its mere presence —
// and hand its value to a server-side Appwrite client via `setSession()`,
// then call Account.get(). That round-trip to Appwrite is what actually
// proves the session is valid; a forged or expired cookie fails there.
//
// Admin status itself is modeled as an Appwrite user *label* named "admin"
// (see docs/quiz-platform-db-schema.md §Auth). Account.get() returns the
// caller's own user object, which includes `labels`, so no extra API call
// (e.g. a Teams membership lookup) is needed to check it.

import { cookies } from "next/headers";
import { Client, Account } from "node-appwrite";

export interface SessionCheckResult {
  isAdmin: boolean;
  userId?: string;
}

function getEndpoint(): string {
  return process.env.APPWRITE_ENDPOINT ?? "";
}

function getProjectId(): string {
  return process.env.APPWRITE_PROJECT_ID ?? "";
}

function sessionCookieName(): string {
  return `a_session_${getProjectId()}`;
}

// Appwrite falls back to this cookie name in environments where the
// primary one can't be set (e.g. some third-party-cookie-blocking
// browsers) — check it as a fallback, not a replacement.
function legacySessionCookieName(): string {
  return `a_session_${getProjectId()}_legacy`;
}

function parseCookieHeader(header: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

// Validates a raw session secret against Appwrite and checks for the
// "admin" label. This is the one place that talks to Appwrite — both
// entry points below just differ in how they obtain `secret`.
async function checkSession(
  secret: string | undefined
): Promise<SessionCheckResult> {
  if (!secret) return { isAdmin: false };

  const client = new Client()
    .setEndpoint(getEndpoint())
    .setProject(getProjectId())
    .setSession(secret);

  const account = new Account(client);

  try {
    const user = await account.get();
    const labels = Array.isArray((user as { labels?: unknown }).labels)
      ? ((user as { labels: string[] }).labels)
      : [];
    return { isAdmin: labels.includes("admin"), userId: user.$id };
  } catch {
    // Expired, revoked, or forged session secret — Account.get() throws.
    return { isAdmin: false };
  }
}

// For app/api/admin/* route handlers, which receive a real Request.
export async function requireAdmin(request: Request): Promise<SessionCheckResult> {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return { isAdmin: false };

  const parsed = parseCookieHeader(cookieHeader);
  const secret = parsed[sessionCookieName()] ?? parsed[legacySessionCookieName()];
  return checkSession(secret);
}

// For Server Components (e.g. app/admin/layout.tsx), which don't receive a
// Request and instead read incoming cookies via next/headers.
export async function requireAdminFromCookies(): Promise<SessionCheckResult> {
  const store = await cookies();
  const secret =
    store.get(sessionCookieName())?.value ??
    store.get(legacySessionCookieName())?.value;
  return checkSession(secret);
}
