// types/index.ts
// Shared TypeScript types mirroring the Appwrite schema in
// docs/quiz-platform-db-schema.md. Keep these in sync with any schema change.

export interface Quiz {
  $id: string;
  title: string;
  subject: string;
  slug: string;
  duration_minutes: number;
  is_published: boolean;
  is_paused: boolean;
  pass_threshold_pct?: number | null;
  created_at: string;
  updated_at: string;
}

export type OptionKey = "A" | "B" | "C" | "D" | "E";

export interface Question {
  $id: string;
  quiz_id: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  // D and E are optional: a question can have 4 or 5 options. Renderers and
  // validators must treat an option as "present" based on non-empty string,
  // not on a fixed-length OPTION_KEYS array.
  option_d?: string;
  option_e?: string;
  correct_option: OptionKey;
  explanation?: string;
  // Provenance tag (e.g. "MDC", "STG", "Gerontology"). Admin-only — never
  // sent to the student's browser pre-submission, same as correct_option
  // and explanation. Optional so existing questions without it still work.
  source?: string;
  order: number;
}

// Version of Question safe to send to the student's browser before submission.
// correct_option, explanation, and source are intentionally omitted.
// option_order is added (not part of Question/the db schema) — a per-request
// shuffle of whichever letters are actually present, computed server-side in
// getPublicQuestionsForQuiz(). The UI renders options in this order; the
// underlying letter each option is submitted/graded under never changes, so
// shuffling display order carries no scoring risk.
export type QuestionPublic = Omit<
  Question,
  "correct_option" | "explanation" | "source"
> & {
  option_order: OptionKey[];
};

export interface Attempt {
  $id: string;
  quiz_id: string;
  student_name: string;
  student_email: string;
  // Positional, 1:1 with the quiz's questions in `order` — no per-attempt
  // shuffling is implemented (see the note on QuestionPublic above), so the
  // client sends answers in that same fixed order and scoreAttempt() reads
  // them by index.
  answers: (OptionKey | null)[];
  score: number;
  total: number;
  percentage: number;
  timed_out: boolean;
  // Number of times the student's tab was hidden, backgrounded, or lost
  // focus during the quiz phase (switched app/tab, minimized, took a
  // screenshot gesture on some OSes, etc). Not proof of cheating on its
  // own — it's a deterrent/signal, surfaced to the admin on the attempts
  // table, not used to block or penalize automatically.
  tab_switches: number;
  started_at: string;
  finished_at: string;
}

// One row per question, in quiz order — covers both correct and incorrect
// answers (not just misses), so the results screen can show the reasoning
// behind every question, not only the ones the student got wrong.
export interface ReviewedQuestion {
  question_text: string;
  your_answer: OptionKey | null;
  correct_answer: OptionKey;
  is_correct: boolean;
  explanation?: string;
}

export interface ScoringResult {
  score: number;
  total: number;
  percentage: number;
  timed_out: boolean;
  // Full per-question breakdown, correct and incorrect alike. Replaces the
  // old `missed`-only array — see ReviewedQuestion.
  review: ReviewedQuestion[];
}

export interface SubmitAttemptPayload {
  quiz_id: string;
  student_name: string;
  student_email: string;
  // Positional — see the note on Attempt.answers above.
  answers: (OptionKey | null)[];
  started_at: string;
  timed_out: boolean;
  tab_switches: number;
}
