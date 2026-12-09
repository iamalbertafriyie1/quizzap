// GET/POST — list and create quizzes, used by the admin dashboard.
// Requires a valid admin session (checked via lib/auth.ts).

import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createQuiz, listQuizzes } from "@/lib/appwrite/collections";
import type { CreateQuizInput } from "@/lib/appwrite/collections";

export async function GET(request: Request) {
  const { isAdmin } = await requireAdmin(request);
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const subject = searchParams.get("subject") ?? undefined;
  const limitParam = searchParams.get("limit");
  const offsetParam = searchParams.get("offset");

  // Admin dashboard needs to see drafts too, so publishedOnly stays false
  // here (it's only forced true on the public-facing listing, if any).
  const quizzes = await listQuizzes({
    subject,
    limit: limitParam ? Number(limitParam) : undefined,
    offset: offsetParam ? Number(offsetParam) : undefined,
  });

  return NextResponse.json({ quizzes });
}

export async function POST(request: Request) {
  const { isAdmin } = await requireAdmin(request);
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as
    | Partial<CreateQuizInput>
    | null;

  if (
    !body ||
    typeof body.title !== "string" ||
    typeof body.subject !== "string" ||
    typeof body.slug !== "string" ||
    typeof body.duration_minutes !== "number"
  ) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const quiz = await createQuiz({
    title: body.title,
    subject: body.subject,
    slug: body.slug,
    duration_minutes: body.duration_minutes,
    is_published: body.is_published ?? false,
    is_paused: false,
    pass_threshold_pct: body.pass_threshold_pct ?? null,
  });

  return NextResponse.json({ quiz }, { status: 201 });
}
