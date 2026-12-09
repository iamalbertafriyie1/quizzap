// Shown when an /admin/quizzes/[quizId]/* route's quizId doesn't resolve
// to a real quiz (deleted, or a bad link).

import Link from "next/link";

export default function QuizDetailNotFound() {
  return (
    <section>
      <h1>Quiz not found</h1>
      <p>This quiz may have been deleted.</p>
      <Link className="btn btn-primary" href="/admin/quizzes">
        Back to quizzes
      </Link>
    </section>
  );
}
