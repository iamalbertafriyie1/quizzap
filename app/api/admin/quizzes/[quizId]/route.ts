// GET/PATCH/DELETE for a single quiz, backing the quiz edit/detail screen
// at /admin/quizzes/[quizId].

import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  deleteQuiz,
  getQuizById,
  updateQuiz,
} from "@/lib/appwrite/collections";
import type { UpdateQuizInput } from "@/lib/appwrite/collections";

interface RouteParams {
  params: Promise<{ quizId: string }>;
}

export async function GET(request: Request, { params }: RouteParams) {
  const { isAdmin } = await requireAdmin(request);
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { quizId } = await params;
  const quiz = await getQuizById(quizId);
  if (!quiz) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ quiz });
}

export async function PATCH(request: Request, { params }: RouteParams) {
  const { isAdmin } = await requireAdmin(request);
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as
    | UpdateQuizInput
    | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { quizId } = await params;
  const quiz = await updateQuiz(quizId, body);
  return NextResponse.json({ quiz });
}

export async function DELETE(request: Request, { params }: RouteParams) {
  const { isAdmin } = await requireAdmin(request);
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { quizId } = await params;
  await deleteQuiz(quizId);
  return NextResponse.json({ deleted: true });
}
