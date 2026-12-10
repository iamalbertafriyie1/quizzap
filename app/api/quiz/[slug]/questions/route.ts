// app/api/quiz/[slug]/questions/route.ts
// GET — server-side only. Fetches questions for a quiz using the server
// API key, strips correct_option and explanation, and returns only what
// the student's browser is allowed to see.

import { NextResponse } from "next/server";
import {
  getPublicQuestionsForQuiz,
  getQuizBySlug,
} from "@/lib/appwrite/collections";
import {
  getQuizAvailability,
  QUIZ_AVAILABILITY_STUDENT_MESSAGE,
} from "@/lib/quizAvailability";

// Without this, Next.js treats this handler as static (it reads no
// cookies/headers/search params) and caches its JSON response at build
// time — so edits to question documents (e.g. adding option_e to an
// existing question) never reach the browser until the next deploy.
// Same reasoning as the force-dynamic on app/quiz/[slug]/page.tsx.
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const quiz = await getQuizBySlug(slug);

  // A genuinely unknown slug is the only case that gets 404 — every real
  // quiz is publicly listed/visible now (see lib/quizAvailability.ts), so
  // there's nothing left to cloak a draft or a paused quiz behind.
  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
  }

  const availability = getQuizAvailability(quiz);
  if (availability !== "open") {
    // 403, not 404 — the quiz exists and the student is allowed to know
    // that; they're just not allowed to attempt it right now. Also covers
    // the case where an admin pauses a quiz after a student already passed
    // the terms/name screens but before this fetch resolves.
    return NextResponse.json(
      { error: QUIZ_AVAILABILITY_STUDENT_MESSAGE[availability] },
      { status: 403 },
    );
  }

  // getPublicQuestionsForQuiz() strips correct_option/explanation at the
  // data-access layer (lib/appwrite/collections.ts) — this route never
  // sees them, so there's nothing here that could accidentally leak them.
  const questions = await getPublicQuestionsForQuiz(quiz.$id);

  return NextResponse.json({
    quiz: {
      id: quiz.$id,
      title: quiz.title,
      subject: quiz.subject,
      duration_minutes: quiz.duration_minutes,
    },
    questions,
  });
}
