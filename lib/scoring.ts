// Pure scoring logic, kept separate from the API route so it can be
// unit-tested without mocking an HTTP request. See docs/quiz-platform-db-schema.md
// section "Server-side scoring logic" for the reference algorithm.

import type { Question, OptionKey, ScoringResult } from "@/types/index";

export interface ScoreInput {
  questions: Question[];
  answers: (OptionKey | null)[];
  startedAt: Date;
  finishedAt: Date;
  durationMinutes: number;
  gracePeriodMinutes?: number;
}

export function scoreAttempt(input: ScoreInput): ScoringResult {
  const {
    questions,
    answers,
    startedAt,
    finishedAt,
    durationMinutes,
    gracePeriodMinutes = 0,
  } = input;

  let score = 0;
  const missed: ScoringResult["missed"] = [];

  questions.forEach((q, i) => {
    const given = answers[i] ?? null;
    if (given === q.correct_option) {
      score += 1;
    } else {
      missed.push({
        question_text: q.question_text,
        your_answer: given,
        correct_answer: q.correct_option,
        explanation: q.explanation,
      });
    }
  });

  const total = questions.length;
  const percentage = total > 0 ? (score / total) * 100 : 0;

  const elapsedMinutes =
    (finishedAt.getTime() - startedAt.getTime()) / (1000 * 60);
  const timed_out = elapsedMinutes > durationMinutes + gracePeriodMinutes;

  return { score, total, percentage, timed_out, missed };
}
