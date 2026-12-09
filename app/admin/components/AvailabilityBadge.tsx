// Small shared badge for a quiz's admin-facing status. Distinct from the
// public QUIZ_AVAILABILITY_LABEL wording (that's phrased for students);
// this one maps 1:1 onto the same three states so the admin dashboard,
// quiz list, and quiz detail page never drift out of sync with each other.

import type { QuizAvailabilityInput } from "@/lib/quizAvailability";
import { getQuizAvailability } from "@/lib/quizAvailability";

export default function AvailabilityBadge({
  quiz,
}: {
  quiz: QuizAvailabilityInput;
}) {
  const availability = getQuizAvailability(quiz);

  const className =
    availability === "open"
      ? "badge badge-published"
      : availability === "paused"
        ? "badge badge-paused"
        : "badge badge-draft";

  const label =
    availability === "open"
      ? "Published"
      : availability === "paused"
        ? "Paused"
        : "Draft";

  return <span className={className}>{label}</span>;
}
