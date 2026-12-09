// Renders score, percentage, and the missed-question breakdown — using
// only the data returned from /api/submit-attempt, never anything
// computed client-side, per the trust model in the decisions doc.

import Link from "next/link";
import type { ScoringResult } from "@/types/index";

export interface ResultsScreenProps {
  result: ScoringResult;
}

export default function ResultsScreen({ result }: ResultsScreenProps) {
  return (
    <section className="container">
      <div className="card">
        <div className="results-actions results-actions-top">
          <Link className="btn btn-primary" href="/">
            Back to home
          </Link>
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
        <h3>Missed questions</h3>
        <ul className="missed-list">
          {result.missed.map((m, i) => (
            <li key={i} className="missed-item">
              <p>{m.question_text}</p>
              <p className="your-answer">Your answer: {m.your_answer ?? "—"}</p>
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
        </div>
      </div>
    </section>
  );
}
