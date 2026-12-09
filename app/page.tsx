// Public landing page. Lists every published quiz so a student can browse
// and start one without needing a direct link — the direct-link flow
// (/quiz/[slug]) still works unchanged for shared links.
//
// Server Component: listQuizzes() is safe to call directly here (unlike
// from a Client Component) because this file never ships to the browser
// bundle as code that runs client-side with the API key.

import Link from "next/link";
import { listQuizzes } from "@/lib/appwrite/collections";
import {
  getQuizAvailability,
  QUIZ_AVAILABILITY_LABEL,
} from "@/lib/quizAvailability";

// Always reflect the live set of quizzes — never statically cached at
// build time (Appwrite isn't reachable during the build step).
export const dynamic = "force-dynamic";

export default async function HomePage() {
  // Every quiz is listed here, published or not — draft/paused state only
  // gates whether a student can *take* it, not whether they can see it
  // exists (see lib/quizAvailability.ts). publishedOnly is intentionally
  // left off.
  const quizzes = await listQuizzes();

  return (
    <main className="page">
      <div className="home-hero">
        <h1>QuizApp</h1>
        <p>
          Pick a quiz below, or open the direct link your instructor shared
          with you. Quizzes your instructor hasn&apos;t opened yet are shown
          but can&apos;t be started.
        </p>
      </div>

      {quizzes.length === 0 ? (
        <p className="admin-empty" style={{ textAlign: "center" }}>
          No quizzes have been added yet. Check back soon.
        </p>
      ) : (
        <div className="quiz-grid">
          {quizzes.map((quiz) => {
            const availability = getQuizAvailability(quiz);
            const open = availability === "open";
            const statusLabel = QUIZ_AVAILABILITY_LABEL[availability];

            const cardBody = (
              <>
                <span>
                  <span className="quiz-grid-card-title">{quiz.title}</span>
                  <br />
                  <span className="quiz-grid-card-subject">
                    {quiz.subject}
                  </span>
                </span>
                <span className="quiz-grid-card-meta">
                  {!open && (
                    <span
                      className={`badge ${
                        availability === "paused"
                          ? "badge-paused"
                          : "badge-draft"
                      }`}
                    >
                      {statusLabel}
                    </span>
                  )}
                  {quiz.duration_minutes} min
                </span>
              </>
            );

            return open ? (
              <Link
                key={quiz.$id}
                href={`/quiz/${quiz.slug}`}
                className="quiz-grid-card"
              >
                {cardBody}
              </Link>
            ) : (
              <div
                key={quiz.$id}
                className="quiz-grid-card quiz-grid-card-locked"
                aria-disabled="true"
                title={`Not open yet: ${statusLabel.toLowerCase()}`}
              >
                {cardBody}
              </div>
            );
          })}
        </div>
      )}

      <div className="home-footer-link">
        <Link href="/admin/login">Instructor / admin login</Link>
      </div>
    </main>
  );
}
