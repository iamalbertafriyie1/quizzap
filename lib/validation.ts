// Shared validation helpers, used both client-side (instant form feedback)
// and server-side (never trust client validation alone).

import type { OptionKey, SubmitAttemptPayload } from "@/types/index";

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isNonEmptyName(name: string): boolean {
  return name.trim().length > 0;
}

export function isValidOptionArray(
  answers: unknown,
  expectedLength: number,
): answers is (OptionKey | null)[] {
  if (!Array.isArray(answers) || answers.length !== expectedLength) {
    return false;
  }
  return answers.every(
    (a) =>
      a === null ||
      a === "A" ||
      a === "B" ||
      a === "C" ||
      a === "D" ||
      a === "E",
  );
}

export function validateSubmitAttemptPayload(
  body: unknown,
): body is SubmitAttemptPayload {
  if (typeof body !== "object" || body === null) return false;
  const b = body as Record<string, unknown>;
  return (
    typeof b.quiz_id === "string" &&
    typeof b.student_name === "string" &&
    isNonEmptyName(b.student_name) &&
    typeof b.student_email === "string" &&
    isValidEmail(b.student_email) &&
    Array.isArray(b.answers) &&
    typeof b.started_at === "string" &&
    typeof b.timed_out === "boolean" &&
    typeof b.tab_switches === "number" &&
    Number.isFinite(b.tab_switches) &&
    b.tab_switches >= 0
  );
}
