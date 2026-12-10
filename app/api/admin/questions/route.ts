// GET/POST/PATCH/DELETE — CRUD for questions within a quiz, backing the
// question-authoring admin page.

import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  createQuestion,
  deleteQuestion,
  getQuestionsForQuiz,
  updateQuestion,
} from "@/lib/appwrite/collections";
import type {
  CreateQuestionInput,
  UpdateQuestionInput,
} from "@/lib/appwrite/collections";

// GET /api/admin/questions?quiz_id=... — full rows (correct_option
// included) for the authoring UI, which is why this route is admin-gated.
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

  const questions = await getQuestionsForQuiz(quizId);
  return NextResponse.json({ questions });
}

export async function POST(request: Request) {
  const { isAdmin } = await requireAdmin(request);
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request
    .json()
    .catch(() => null)) as Partial<CreateQuestionInput> | null;

  if (
    !body ||
    typeof body.quiz_id !== "string" ||
    typeof body.question_text !== "string" ||
    typeof body.option_a !== "string" ||
    typeof body.option_b !== "string" ||
    typeof body.option_c !== "string" ||
    (body.option_d !== undefined && typeof body.option_d !== "string") ||
    (body.option_e !== undefined && typeof body.option_e !== "string") ||
    (body.correct_option !== "A" &&
      body.correct_option !== "B" &&
      body.correct_option !== "C" &&
      body.correct_option !== "D" &&
      body.correct_option !== "E") ||
    typeof body.order !== "number"
  ) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const question = await createQuestion({
    quiz_id: body.quiz_id,
    question_text: body.question_text,
    option_a: body.option_a,
    option_b: body.option_b,
    option_c: body.option_c,
    option_d: body.option_d,
    option_e: body.option_e,
    correct_option: body.correct_option,
    explanation: body.explanation,
    order: body.order,
  });

  return NextResponse.json({ question }, { status: 201 });
}

export async function PATCH(request: Request) {
  const { isAdmin } = await requireAdmin(request);
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as
    | ({ id?: string } & UpdateQuestionInput)
    | null;

  if (!body || typeof body.id !== "string") {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const { id, ...data } = body;
  const question = await updateQuestion(id, data);
  return NextResponse.json({ question });
}

export async function DELETE(request: Request) {
  const { isAdmin } = await requireAdmin(request);
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  await deleteQuestion(id);
  return NextResponse.json({ deleted: true });
}
