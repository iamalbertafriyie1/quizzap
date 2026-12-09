// Server-side admin login. Replaces the browser calling Appwrite directly
// (Account.createEmailPasswordSession from the client SDK) — on Appwrite
// Cloud, a plain localhost (or any non-Appwrite) origin can't receive a
// persisted first-party session cookie from Appwrite's own domain, so the
// web SDK silently falls back to localStorage, which lib/auth.ts's
// cookie-based checks never see (see lib/auth.ts's own comment on how the
// cookie is read, and why it must be read, never issued, by that file —
// this route is the one exception: nothing is issued by Appwrite's SDK
// here, we issue our own cookie after Appwrite confirms the credentials).
//
// Flow: this route uses Account.createEmailPasswordSession with an
// *unprivileged* Appwrite Client (no API key — same endpoint/project as
// lib/appwrite/client.ts, just invoked server-side instead of
// browser-side), gets back { secret, ... }, and sets that secret as our
// own httpOnly cookie on *this* domain. lib/auth.ts then reads it back
// exactly as before — no changes needed there.
import { NextResponse } from "next/server";
import { Client, Account } from "node-appwrite";

function sessionCookieName(): string {
  return `a_session_${process.env.APPWRITE_PROJECT_ID ?? ""}`;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;

  if (!body?.email || !body?.password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 },
    );
  }

  // This MUST be an admin client (API key set) — a keyless server client's
  // createEmailPasswordSession silently succeeds but returns session.secret
  // as an empty string, which produced a cookie that looked present but
  // was never valid, bouncing every login straight back to /admin/login.
  // Confirmed against Appwrite's own SSR auth docs and multiple reports of
  // this exact empty-secret symptom with a keyless client.
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT ?? "")
    .setProject(process.env.APPWRITE_PROJECT_ID ?? "")
    .setKey(process.env.APPWRITE_API_KEY ?? "");

  const account = new Account(client);

  let session;
  try {
    session = await account.createEmailPasswordSession(
      body.email,
      body.password,
    );
  } catch {
    // Wrong credentials, or Appwrite rejected the request — surface a
    // generic message either way, matching the previous client-side
    // behavior rather than leaking Appwrite's own error text.
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 },
    );
  }

  const res = NextResponse.json({ success: true });
  res.cookies.set(sessionCookieName(), session.secret, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(session.expire),
  });
  return res;
}

export async function DELETE() {
  // Log out: just clear our own cookie. We intentionally don't also call
  // Appwrite's deleteSession here — this route never kept an Appwrite
  // client-SDK session alive client-side to delete, and the cookie's own
  // expiry is what actually bounds a stolen secret's lifetime.
  const res = NextResponse.json({ success: true });
  res.cookies.delete(sessionCookieName());
  return res;
}
