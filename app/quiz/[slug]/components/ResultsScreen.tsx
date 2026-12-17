// app/quiz/[slug]/components/ResultsScreen.tsx
// Renders score, percentage, and the full per-question review (correct and
// incorrect alike) — using only the data returned from /api/submit-attempt,
// never anything computed client-side, per the trust model in the
// decisions doc.
//
// Also offers a client-side "Save results" export: a self-contained HTML
// snapshot of this same data, downloaded straight from the browser, so a
// student can revisit it offline later and take their time on corrections.

"use client";

import Link from "next/link";
import type { ScoringResult } from "@/types/index";
import { buildResultsFilename, buildResultsHtml } from "@/lib/exportResults";
import { downloadBlob } from "@/lib/downloadFile";

export interface ResultsScreenProps {
  result: ScoringResult;
  quizTitle: string;
  quizSlug: string;
}

export default function ResultsScreen({
  result,
  quizTitle,
  quizSlug,
}: ResultsScreenProps) {
  function handleExport() {
    const quiz = { title: quizTitle, slug: quizSlug };
    const html = buildResultsHtml(quiz, result);
    downloadBlob(buildResultsFilename(quiz), html, "text/html");
  }

  return (
    <section className="container">
      <div className="card">
        <div className="results-actions results-actions-top">
          <Link className="btn btn-primary" href="/">
            Back to home
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExport}
          >
            Save results for later
          </button>
        </div>
        <div className="results-score">
          {result.score} / {result.total}
        </div>
        <p className="results-percentage">
          {result.percentage.toFixed(1)}% correct
        </p>
        {result.timed_out && (
          <p>
            <span className="results-timedout">
              Submitted automatically because time ran out
            </span>
          </p>
        )}
        <h3>Question review</h3>
        <ul className="missed-list">
          {result.review.map((m, i) => (
            <li
              key={i}
              className={
                m.is_correct ? "missed-item missed-item-correct" : "missed-item"
              }
            >
              <p>
                <span
                  className={
                    m.is_correct
                      ? "review-badge review-badge-correct"
                      : "review-badge"
                  }
                >
                  {m.is_correct ? "Correct" : "Incorrect"}
                </span>{" "}
                {m.question_text}
              </p>
              {!m.is_correct && (
                <p className="your-answer">
                  Your answer: {m.your_answer ?? "—"}
                </p>
              )}
              <p className="correct-answer">
                Correct answer: {m.correct_answer}
              </p>
              {m.explanation && <p>{m.explanation}</p>}
            </li>
          ))}
        </ul>
        <div className="results-actions">
          <Link className="btn btn-primary" href="/">
            Back to home
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExport}
          >
            Save results for later
          </button>
        </div>
      </div>
    </section>
  );
}
