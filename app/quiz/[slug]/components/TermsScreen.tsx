// app/quiz/[slug]/components/TermsScreen.tsx
"use client";

// Renders the instructions/terms text and the "I'm ready" checkbox.

import { useState } from "react";
import type { Quiz } from "@/types";

export interface TermsScreenProps {
  quiz: Quiz;
  onAccept: () => void;
}

export default function TermsScreen({ quiz, onAccept }: TermsScreenProps) {
  const [acknowledged, setAcknowledged] = useState(false);

  return (
    <section className="container">
      <div className="card">
        <h2>{quiz.title}</h2>
        <p className="quiz-meta">
          {quiz.subject} ({quiz.duration_minutes} minutes)
        </p>

        <h3>Before you start</h3>
        <ul>
          <li>
            This is a timed assessment. The {quiz.duration_minutes}-minute
            countdown starts as soon as you click &quot;I&apos;m ready&quot; and
            enter your details.
          </li>
          <li>
            If you accidentally reload this tab mid-quiz, you can pick up right
            where you left off, since your progress is saved in this browser
            tab. Closing the tab, switching browsers, or switching devices
            will lose it, though, so stick to this tab until you submit.
          </li>
          <li>
            You can move between questions freely using the jump grid before
            submitting, and change an answer at any time up to submission.
          </li>
          <li>
            If time runs out before you submit, your current answers are
            submitted automatically, so answer every question you can before
            the timer reaches zero.
          </li>
          <li>
            Enter your name and email accurately. They&apos;re recorded exactly
            as typed and are how your instructor identifies your result,
            though they are not verified.
          </li>
          <li>
            Complete the quiz in one sitting, without outside help or reference
            material, unless your instructor has told you otherwise.
          </li>
          {quiz.pass_threshold_pct != null && (
            <li>The pass mark for this quiz is {quiz.pass_threshold_pct}%.</li>
          )}
          <li>
            Your score is calculated after you submit. Correct answers
            aren&apos;t shown anywhere before then.
          </li>
        </ul>

        <label className="terms-ack">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
          />
          I&apos;ve read the above and I&apos;m ready to begin.
        </label>

        <button
          className="btn btn-primary"
          disabled={!acknowledged}
          onClick={onAccept}
        >
          I&apos;m ready
        </button>
      </div>
    </section>
  );
}
