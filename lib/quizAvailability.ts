// lib/quizAvailability.ts
//
// Single source of truth for "can a student take this quiz right now,"
// shared by the home page, the quiz-taking page, both public API routes,
// and the admin UI. No Appwrite imports here on purpose — unlike
// lib/appwrite/collections.ts, this file is safe to import from Client
// Components (QuizTable, EditQuizForm) as well as server code.
//
// Two independent admin controls, not one:
//   is_published — has the admin allowed this quiz to be attempted at all.
//                  Distinct from *visibility*: every quiz is always listed
//                  on the public home page, published or not, so students
//                  can see what exists even before it's opened to them.
//   is_paused    — a temporary, reversible stop on an otherwise-published
//                  quiz. Overrides is_published: pausing takes effect
//                  immediately, including against a student who already
//                  has the quiz open in their browser (enforced again
//                  server-side in /api/quiz/[slug]/questions and
//                  /api/submit-attempt, not just hidden in the UI).

export type QuizAvailability = "open" | "not_open" | "paused";

export interface QuizAvailabilityInput {
  is_published: boolean;
  is_paused: boolean;
}

export function getQuizAvailability(
  quiz: QuizAvailabilityInput,
): QuizAvailability {
  if (quiz.is_paused) return "paused";
  if (!quiz.is_published) return "not_open";
  return "open";
}

export function isQuizOpenForAttempts(quiz: QuizAvailabilityInput): boolean {
  return getQuizAvailability(quiz) === "open";
}

export const QUIZ_AVAILABILITY_LABEL: Record<QuizAvailability, string> = {
  open: "Open",
  not_open: "Not yet open",
  paused: "Paused",
};

// Shown to a student who lands on a quiz's page while it isn't open —
// via a direct link, a stale tab, or an admin pausing it mid-attempt.
export const QUIZ_AVAILABILITY_STUDENT_MESSAGE: Record<
  Exclude<QuizAvailability, "open">,
  string
> = {
  not_open:
    "This quiz hasn't been opened for attempts yet. Check back soon, or contact your instructor if you believe this is a mistake.",
  paused:
    "This quiz has been temporarily paused by the instructor. Please check back shortly.",
};
