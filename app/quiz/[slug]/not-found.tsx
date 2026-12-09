// Shown when getQuizBySlug() returns null/unpublished and QuizPage calls
// notFound(). Keeps the student from hitting a bare framework 404.

import Link from "next/link";

export default function QuizNotFound() {
  return (
    <main className="page-centered">
      <h1>Quiz not found</h1>
      <p>
        This quiz link is invalid, unpublished, or has been removed. Double
        check the link your instructor shared, or browse open quizzes below.
      </p>
      <Link className="btn btn-primary" href="/">
        Back to home
      </Link>
    </main>
  );
}
