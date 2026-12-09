// GET — fetches attempts for a given quiz (with filtering/sorting
// params), backing the attempts dashboard table and CSV export.

import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listAttemptsForQuiz } from "@/lib/appwrite/collections";

export async function GET(request: Request) {
  const { isAdmin } = await requireAdmin(request);
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const quizId = searchParams.get("quiz_id");
  if (!quizId) {
    return NextResponse.json({ error: "quiz_id is required" }, { status: 400 });
  }

  const limitParam = searchParams.get("limit");
  const offsetParam = searchParams.get("offset");
  const order = searchParams.get("order"); // "asc" | "desc" (default desc)

  const attempts = await listAttemptsForQuiz(quizId, {
    limit: limitParam ? Number(limitParam) : undefined,
    offset: offsetParam ? Number(offsetParam) : undefined,
    orderDesc: order === "asc" ? false : true,
  });

  return NextResponse.json({ quizId, attempts });
}
