// POST — the most security-critical route in the app. Receives the
// student's answers, re-fetches the real correct_option values
// server-side, computes score/percentage/timed_out independently of
// anything the client claims, writes the attempts document, and returns
// the score + missed-question breakdown.

import { NextResponse } from "next/server";
import { isValidOptionArray, validateSubmitAttemptPayload } from "@/lib/validation";
import { scoreAttempt } from "@/lib/scoring";
import {
  createAttempt,
  getQuestionsForQuiz,
  getQuizById,
} from "@/lib/appwrite/collections";
import {
  getQuizAvailability,
  QUIZ_AVAILABILITY_STUDENT_MESSAGE,
} from "@/lib/quizAvailability";

// How much server-clock overrun past duration_minutes we tolerate before
// forcing timed_out = true, to absorb normal network/render latency around
// submit. Not in the db schema doc's table, so kept here rather than as an
// Appwrite attribute — bump if real submissions are getting flagged late
// purely from slow connections.
const GRACE_PERIOD_MINUTES = 2;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  if (!validateSubmitAttemptPayload(body)) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const startedAt = new Date(body.started_at);
  if (Number.isNaN(startedAt.getTime())) {
    return NextResponse.json({ error: "Invalid started_at" }, { status: 400 });
  }

  // 1. Fetch quiz server-side -> duration_minutes.
  const quiz = await getQuizById(body.quiz_id);
  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
  }

  // Re-check availability here too, not just in /api/quiz/[slug]/questions —
  // an admin can pause a quiz at any point during an attempt already in
  // progress, and this is the last gate before a score gets recorded.
  const availability = getQuizAvailability(quiz);
  if (availability !== "open") {
    return NextResponse.json(
      { error: QUIZ_AVAILABILITY_STUDENT_MESSAGE[availability] },
      { status: 403 },
    );
  }

  // 2. Fetch the real questions (correct_option included — this is one of
  // the only two places in the app allowed to read it).
  const questions = await getQuestionsForQuiz(quiz.$id);
  if (questions.length === 0) {
    return NextResponse.json(
      { error: "Quiz has no questions" },
      { status: 409 }
    );
  }

  // The client's answers array must line up 1:1 with the real question
  // count — a mismatched length would silently misalign answers to
  // questions in scoreAttempt()'s index-based comparison.
  if (!isValidOptionArray(body.answers, questions.length)) {
    return NextResponse.json(
      { error: "answers must have one entry per question" },
      { status: 400 }
    );
  }

  // 4. finished_at is server-stamped — authoritative for timing, per the
  // db schema doc. started_at stays client-reported (duration display
  // only), which is exactly what scoreAttempt()'s timing check expects.
  const finishedAt = new Date();

  const result = scoreAttempt({
    questions,
    answers: body.answers,
    startedAt,
    finishedAt,
    durationMinutes: quiz.duration_minutes,
    gracePeriodMinutes: GRACE_PERIOD_MINUTES,
  });

  // Cross-check: trust the client's timed_out:true (it can only hurt the
  // student claiming it), but never its timed_out:false — the server's
  // own elapsed-time computation can still force it true, which is what
  // stops a student from pausing/manipulating their local clock for extra
  // time and then telling the server nothing happened.
  const timed_out = result.timed_out || body.timed_out;

  // Client-reported, same trust level as timed_out: it can only ever make
  // the student look more suspicious, never less, so there's no incentive
  // to lie downward, and nothing server-side to cross-check it against.
  // Rounded/clamped defensively rather than trusted as already-clean input.
  const tab_switches = Math.max(0, Math.round(body.tab_switches));

  await createAttempt({
    quiz_id: quiz.$id,
    student_name: body.student_name.trim(),
    student_email: body.student_email.trim(),
    answers: body.answers,
    score: result.score,
    total: result.total,
    percentage: result.percentage,
    timed_out,
    tab_switches,
    started_at: startedAt.toISOString(),
    finished_at: finishedAt.toISOString(),
  });

  return NextResponse.json({ ...result, timed_out });
}
