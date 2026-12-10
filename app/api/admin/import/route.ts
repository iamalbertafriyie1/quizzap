// POST — accepts existing parsed JSON question banks (Gerontology/
// Gynaecology/etc format: question, options.A-D (E optional), correct,
// explanation) and bulk-creates questions documents for a given quiz.
// Programmatic counterpart to scripts/import-questions.ts and
// scripts/seed-quiz.ts.

import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  createQuestion,
  getQuestionsForQuiz,
} from "@/lib/appwrite/collections";

interface LegacyQuestion {
  question: string;
  // D and E are optional: a bank can mix 4- and 5-option questions.
  options: { A: string; B: string; C: string; D?: string; E?: string };
  correct: "A" | "B" | "C" | "D" | "E";
  explanation?: string;
}

function isLegacyQuestion(q: unknown): q is LegacyQuestion {
  if (typeof q !== "object" || q === null) return false;
  const r = q as Record<string, unknown>;
  if (typeof r.question !== "string") return false;
  if (
    r.correct !== "A" &&
    r.correct !== "B" &&
    r.correct !== "C" &&
    r.correct !== "D" &&
    r.correct !== "E"
  ) {
    return false;
  }
  const opts = r.options as Record<string, unknown> | undefined;
  if (!opts) return false;
  return (
    typeof opts.A === "string" &&
    typeof opts.B === "string" &&
    typeof opts.C === "string" &&
    (opts.D === undefined || typeof opts.D === "string") &&
    (opts.E === undefined || typeof opts.E === "string")
  );
}

export async function POST(request: Request) {
  const { isAdmin } = await requireAdmin(request);
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    quiz_id?: string;
    questions?: LegacyQuestion[];
  } | null;

  if (!body?.quiz_id || !Array.isArray(body.questions)) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const valid = body.questions.filter(isLegacyQuestion);
  if (valid.length === 0) {
    return NextResponse.json(
      {
        imported: 0,
        requested: body.questions.length,
        error: "No valid questions in payload",
      },
      { status: 400 },
    );
  }

  // Append after whatever questions already exist for this quiz, so
  // repeated imports (or imports after manual authoring) don't clobber
  // the `order` field of existing rows.
  const existing = await getQuestionsForQuiz(body.quiz_id);
  let nextOrder = existing.length;

  let imported = 0;
  for (const q of valid) {
    await createQuestion({
      quiz_id: body.quiz_id,
      question_text: q.question,
      option_a: q.options.A,
      option_b: q.options.B,
      option_c: q.options.C,
      option_d: q.options.D,
      option_e: q.options.E,
      correct_option: q.correct,
      explanation: q.explanation,
      order: nextOrder++,
    });
    imported += 1;
  }

  return NextResponse.json({ imported, requested: body.questions.length });
}
