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

export type OptionKey = "A" | "B" | "C" | "D";

export interface Question {
  $id: string;
  quiz_id: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: OptionKey;
  explanation?: string;
  order: number;
}

// Version of Question safe to send to the student's browser before submission.
// correct_option and explanation are intentionally omitted.
export type QuestionPublic = Omit<Question, "correct_option" | "explanation">;

export interface Attempt {
  $id: string;
  quiz_id: string;
  student_name: string;
  student_email: string;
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

export interface MissedQuestion {
  question_text: string;
  your_answer: OptionKey | null;
  correct_answer: OptionKey;
  explanation?: string;
}

export interface ScoringResult {
  score: number;
  total: number;
  percentage: number;
  timed_out: boolean;
  missed: MissedQuestion[];
}

export interface SubmitAttemptPayload {
  quiz_id: string;
  student_name: string;
  student_email: string;
  answers: (OptionKey | null)[];
  started_at: string;
  timed_out: boolean;
  tab_switches: number;
}
