// app/quiz/[slug]/QuizFlow.tsx
"use client";

// Client-side state machine for the student quiz flow. Holds the phase and
// the data collected along the way (name/email, fetched questions, answers,
// start time, final result).
//
// Phases:
//   restoring  -> brief check for an in-progress attempt saved in this tab
//   terms      -> TermsScreen, student accepts instructions
//   form       -> NameEmailForm, collects student_name/student_email
//   loading    -> fetching questions from /api/quiz/[slug]/questions
//   quiz       -> QuestionCard + JumpGrid + Timer question loop
//   submitting -> POST /api/submit-attempt in flight
//   results    -> ResultsScreen, rendering the server-computed ScoringResult
//   error      -> something failed (bad fetch, no questions, etc.)
//
// Resilience: once a student is in the "quiz" phase, their progress
// (answers, current question, startedAt, questions, name/email) is mirrored
// into sessionStorage on every change, keyed per quiz. A reload, crash, or
// accidental navigation-away doesn't lose the attempt — on remount, the
// "restoring" phase checks for a saved attempt and resumes straight into
// "quiz" with everything restored, including the real remaining time (Timer
// is wall-clock based off the original startedAt, not a fresh countdown).
// Deliberately sessionStorage, not localStorage: progress should still not
// outlive the tab/browser session once it's closed, matching the "complete
// it in one sitting" instruction on the terms screen. Storage is
// best-effort — if it's unavailable (private browsing, quota, disabled)
// the quiz still works, it just can't survive a reload.

import { useEffect, useState } from "react";
import type { OptionKey, QuestionPublic, Quiz, ScoringResult } from "@/types";
import type { QuizAvailability } from "@/lib/quizAvailability";
import { QUIZ_AVAILABILITY_STUDENT_MESSAGE } from "@/lib/quizAvailability";
import TermsScreen from "./components/TermsScreen";
import NameEmailForm from "./components/NameEmailForm";
import QuestionCard from "./components/QuestionCard";
import JumpGrid from "./components/JumpGrid";
import Timer from "./components/Timer";
import ResultsScreen from "./components/ResultsScreen";
import ScreenWatermark from "./components/ScreenWatermark";

type Phase =
  | "restoring"
  | "unavailable"
  | "terms"
  | "form"
  | "loading"
  | "quiz"
  | "submitting"
  | "results"
  | "error";

// Questions are shown in batches of this size per screen, rather than one
// at a time — a student answers a whole page of questions, then moves on,
// instead of clicking Next after every single question.
const PAGE_SIZE = 10;

interface StoredProgress {
  studentName: string;
  studentEmail: string;
  // Deliberately NOT persisted/restored here — question content is always
  // re-fetched live on restore (see the restore effect below) so a stale
  // snapshot can never silently serve an old version of the question bank.
  // Kept optional so older sessionStorage entries written before this
  // change (which do include it) still parse without failing validation.
  questions?: QuestionPublic[];
  answers: Record<string, OptionKey | null>;
  startedAt: string;
  currentIndex: number;
  tabSwitches: number;
}

const STORAGE_PREFIX = "quizapp:progress:";

function storageKey(quizId: string): string {
  return `${STORAGE_PREFIX}${quizId}`;
}

function loadProgress(quizId: string): StoredProgress | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey(quizId));
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredProgress> | null;
    if (
      !parsed ||
      typeof parsed.studentName !== "string" ||
      typeof parsed.studentEmail !== "string" ||
      typeof parsed.startedAt !== "string" ||
      typeof parsed.answers !== "object" ||
      parsed.answers === null
    ) {
      return null;
    }
    // Note: parsed.questions is intentionally not validated or returned —
    // see the StoredProgress comment above. Older entries may still have
    // it on disk; it's just ignored here.

    return {
      studentName: parsed.studentName,
      studentEmail: parsed.studentEmail,
      answers: parsed.answers as Record<string, OptionKey | null>,
      startedAt: parsed.startedAt,
      currentIndex:
        typeof parsed.currentIndex === "number" ? parsed.currentIndex : 0,
      // Falls back to 0 for progress saved before this field existed,
      // rather than failing the whole restore over one missing count.
      tabSwitches:
        typeof parsed.tabSwitches === "number" ? parsed.tabSwitches : 0,
    };
  } catch {
    // Corrupt JSON, storage disabled, or inaccessible — treat as no saved
    // progress rather than letting a malformed snapshot crash the page.
    return null;
  }
}

function saveProgress(quizId: string, progress: StoredProgress): void {
  try {
    window.sessionStorage.setItem(storageKey(quizId), JSON.stringify(progress));
  } catch {
    // Best-effort — quota exceeded or storage blocked. The quiz still
    // works in-memory; it just won't survive a reload this time.
  }
}

function clearProgress(quizId: string): void {
  try {
    window.sessionStorage.removeItem(storageKey(quizId));
  } catch {
    // Nothing to do — if storage never worked there's nothing to clear.
  }
}

export interface QuizFlowProps {
  quiz: Quiz;
  // Computed server-side (see page.tsx) from the quiz doc at request time —
  // not re-derived from `quiz` here, so a stale client bundle never has to
  // re-implement lib/quizAvailability.ts's rules.
  availability: QuizAvailability;
}

export default function QuizFlow({ quiz, availability }: QuizFlowProps) {
  const [phase, setPhase] = useState<Phase>("restoring");
  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [questions, setQuestions] = useState<QuestionPublic[]>([]);
  const [answers, setAnswers] = useState<Record<string, OptionKey | null>>({});
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [result, setResult] = useState<ScoringResult | null>(null);

  // Navigation within the quiz phase. Index into `questions`, not a question
  // id, since JumpGrid and prev/next both work off position.
  const [currentIndex, setCurrentIndex] = useState(0);

  // Whenever the student lands on a new question — via Next/Previous (which
  // moves currentIndex to the new page's first question) or via JumpGrid
  // (which can target any question on any page) — bring that question's
  // card into view. Without this, the browser keeps whatever scroll
  // position it had on the previous page, which on a 10-question page can
  // leave the student looking at question 10 right after clicking Next, or
  // staring at the wrong card after a JumpGrid click lands on a new page.
  // "auto" (not "smooth") on page turns so it reads as a fresh screen, not
  // an animated scroll the student has to wait out.
  useEffect(() => {
    const card = document.getElementById(`question-${currentIndex}`);
    if (card) {
      card.scrollIntoView({ behavior: "auto", block: "start" });
    } else {
      // Fallback: if the card isn't found for any reason, at least don't
      // leave the student stranded mid-page.
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [currentIndex]);

  // Counts how many times this tab lost focus/visibility once the quiz
  // phase started — see the useEffect below. A signal for the admin, never
  // used client-side to block or auto-fail anything.
  const [tabSwitches, setTabSwitches] = useState(0);

  // Runs once on mount, before anything else is shown: resume an
  // in-progress attempt if one was saved for this quiz, otherwise fall
  // through to the normal terms screen. Using a dedicated "restoring"
  // phase (rather than defaulting to "terms" and flashing to "quiz") keeps
  // a brand-new visitor and a resumed one from seeing a flicker either way.
  useEffect(() => {
    const saved = loadProgress(quiz.$id);

    if (saved) {
      setStudentName(saved.studentName);
      setStudentEmail(saved.studentEmail);
      setAnswers(saved.answers);
      setStartedAt(saved.startedAt);
      setCurrentIndex(saved.currentIndex);
      setTabSwitches(saved.tabSwitches);

      // Deliberately NOT trusting saved.questions here. A sessionStorage
      // snapshot can be arbitrarily old — if a question bank was edited
      // (an option added, text corrected, a question re-ordered) after this
      // snapshot was written, resuming from it would silently show the
      // stale version for the rest of the attempt, with no way to tell.
      // Answers are keyed by question $id (not array position), so
      // re-fetching live questions here and keeping the saved answers is
      // safe even if order or content changed since the snapshot was made.
      setPhase("loading");
      fetch(`/api/quiz/${quiz.slug}/questions`)
        .then(async (res) => {
          if (!res.ok) {
            const body = await res.json().catch(() => null);
            setErrorMessage(
              body?.error ?? "Couldn't reload the quiz. Please try again.",
            );
            setPhase("error");
            return;
          }
          const data: { questions: QuestionPublic[] } = await res.json();
          if (!data.questions || data.questions.length === 0) {
            setErrorMessage("This quiz has no questions yet.");
            setPhase("error");
            return;
          }
          setQuestions(data.questions);
          setPhase("quiz");
        })
        .catch(() => {
          setErrorMessage(
            "Couldn't reload the quiz. Check your connection and try again.",
          );
          setPhase("error");
        });
    } else if (availability !== "open") {
      // No in-progress attempt to resume, and the admin hasn't opened this
      // quiz (or has paused it) — don't let a student click through terms
      // and name/email only to be turned away at the questions fetch.
      setPhase("unavailable");
    } else {
      setPhase("terms");
    }
    // Intentionally run only once, against the quiz this flow was mounted
    // for — restoration is a mount-time concern, not an ongoing sync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mirror progress into sessionStorage while an attempt is live, so a
  // reload/crash/accidental navigation can resume instead of losing
  // everything. Deliberately scoped to "quiz" only — nothing to save
  // before questions exist, and submitting/results/error clear or
  // supersede it anyway.
  useEffect(() => {
    if (phase !== "quiz" || !startedAt) return;
    saveProgress(quiz.$id, {
      studentName,
      studentEmail,
      // questions deliberately omitted — see StoredProgress comment.
      answers,
      startedAt,
      currentIndex,
      tabSwitches,
    });
  }, [
    phase,
    quiz.$id,
    studentName,
    studentEmail,
    answers,
    startedAt,
    currentIndex,
    tabSwitches,
  ]);

  // Deterrent signal, not a prevention mechanism: a website has no way to
  // block or even detect a native screenshot, screen recording, or a photo
  // taken with a second device — see the conversation this came from. What
  // it CAN see is the tab losing focus or visibility, which happens when a
  // student switches apps, opens another window, or backgrounds the
  // browser, so this is recorded as a count the admin can glance at
  // alongside each attempt.
  useEffect(() => {
    if (phase !== "quiz") return;

    // visibilitychange alone (not also window "blur") deliberately: blur
    // also fires for things like clicking into an undocked devtools panel,
    // which would double-count the same real switch and add noise without
    // adding signal — document.hidden is the more reliable "actually went
    // away" check, and it's what fires when a phone's app-switcher,
    // lock screen, or another app comes to the foreground.
    function onVisibilityChange() {
      if (document.hidden) setTabSwitches((prev) => prev + 1);
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [phase]);

  async function handleNameEmailSubmit(name: string, email: string) {
    setStudentName(name);
    setStudentEmail(email);
    setPhase("loading");

    try {
      const res = await fetch(`/api/quiz/${quiz.slug}/questions`);

      if (!res.ok) {
        // 403 carries a specific, student-facing reason (not open yet /
        // paused — see lib/quizAvailability.ts); anything else falls back
        // to a generic message rather than guessing.
        const body = await res.json().catch(() => null);
        setErrorMessage(
          body?.error ??
            (res.status === 404
              ? "This quiz is no longer available."
              : "Couldn't load the quiz. Please try again."),
        );
        setPhase("error");
        return;
      }

      const data: { questions: QuestionPublic[] } = await res.json();

      if (!data.questions || data.questions.length === 0) {
        setErrorMessage("This quiz has no questions yet.");
        setPhase("error");
        return;
      }

      setQuestions(data.questions);
      // Recorded after the fetch resolves, not before — this is what gets
      // cross-checked server-side against finished_at in /api/submit-attempt,
      // so it should reflect when the student actually started answering.
      setStartedAt(new Date().toISOString());
      setPhase("quiz");
    } catch {
      setErrorMessage(
        "Couldn't load the quiz. Check your connection and try again.",
      );
      setPhase("error");
    }
  }

  const answeredIndexes = questions.reduce<number[]>((acc, q, i) => {
    if (answers[q.$id] != null) acc.push(i);
    return acc;
  }, []);

  // Questions are grouped into fixed-size pages; currentIndex (still the
  // single source of truth for storage/JumpGrid) is just used here to
  // derive which page it falls on and where that page starts.
  const currentPage = Math.floor(currentIndex / PAGE_SIZE);
  const pageStart = currentPage * PAGE_SIZE;
  const pageQuestions = questions.slice(pageStart, pageStart + PAGE_SIZE);
  const totalPages = Math.ceil(questions.length / PAGE_SIZE);
  const isLastPage = currentPage === totalPages - 1;

  function handleSelectOption(questionId: string, option: OptionKey) {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  }

  // Jumping (from JumpGrid) still targets an individual question index —
  // it just also moves currentIndex to that question's page, so the
  // question the student clicked is the one visible after the jump.
  function goToIndex(index: number) {
    if (index < 0 || index >= questions.length) return;
    setCurrentIndex(index);
  }

  function goToPage(page: number) {
    if (page < 0 || page >= totalPages) return;
    setCurrentIndex(page * PAGE_SIZE);
  }

  // Shared by the manual "Submit" button and Timer's onTimeUp — the only
  // difference is the timed_out flag the client reports (the server never
  // trusts timed_out:false on its own, per the trust model in
  // docs/quiz-platform-decisions.md §6, but it can act on timed_out:true
  // immediately to auto-submit on the student's behalf).
  async function handleSubmit(timedOut: boolean) {
    // Guards against double submission — e.g. the student clicking Submit
    // right as the timer also fires onTimeUp.
    if (phase === "submitting") return;

    setPhase("submitting");

    // answers must line up 1:1 with `questions` by index — the server's
    // scoreAttempt() compares them positionally, not by question id.
    const orderedAnswers: (OptionKey | null)[] = questions.map(
      (q) => answers[q.$id] ?? null,
    );

    try {
      const res = await fetch("/api/submit-attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quiz_id: quiz.$id,
          student_name: studentName,
          student_email: studentEmail,
          answers: orderedAnswers,
          started_at: startedAt,
          timed_out: timedOut,
          tab_switches: tabSwitches,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setErrorMessage(
          body?.error ?? "Couldn't submit your attempt. Please try again.",
        );
        setPhase("error");
        return;
      }

      const data: ScoringResult = await res.json();
      setResult(data);
      // The attempt is now recorded server-side — nothing left to resume.
      clearProgress(quiz.$id);
      setPhase("results");
    } catch {
      // Left uncleared on purpose: a network failure here means the server
      // never got the submission, so the saved progress is still the
      // student's only copy of their answers. They can reload and retry
      // from where they left off instead of losing everything.
      setErrorMessage(
        "Couldn't reach the server to submit your attempt. Check your connection and try again.",
      );
      setPhase("error");
    }
  }

  return (
    <main className="page">
      {phase === "restoring" && (
        <div className="container">
          <p>Loading…</p>
        </div>
      )}

      {phase === "unavailable" && (
        <div className="container">
          <div className="card">
            <h2>{quiz.title}</h2>
            <p>
              {
                QUIZ_AVAILABILITY_STUDENT_MESSAGE[
                  availability as Exclude<typeof availability, "open">
                ]
              }
            </p>
          </div>
        </div>
      )}

      {phase === "terms" && (
        <TermsScreen quiz={quiz} onAccept={() => setPhase("form")} />
      )}

      {phase === "form" && <NameEmailForm onSubmit={handleNameEmailSubmit} />}

      {phase === "loading" && (
        <div className="container">
          <p>Loading questions…</p>
        </div>
      )}

      {phase === "quiz" && pageQuestions.length > 0 && startedAt && (
        <div
          className="container quiz-layout quiz-protected"
          onCopy={(e) => e.preventDefault()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <ScreenWatermark
            label={`${studentName} · ${studentEmail}`}
            timestamp={startedAt}
          />
          <div className="quiz-sidebar">
            <p className="quiz-meta">
              {quiz.title}: {answeredIndexes.length}/{questions.length} answered
            </p>
            <p className="quiz-meta quiz-meta-page">
              Page {currentPage + 1} of {totalPages}
            </p>
            <p className="quiz-meta quiz-meta-notice">
              This screen is watermarked with your name and email.
            </p>
            <Timer
              startedAt={startedAt}
              durationMinutes={quiz.duration_minutes}
              onTimeUp={() => handleSubmit(true)}
            />
            <JumpGrid
              totalQuestions={questions.length}
              currentIndex={currentIndex}
              answeredIndexes={answeredIndexes}
              onJump={goToIndex}
            />
          </div>

          <div className="quiz-main">
            {pageQuestions.map((question, i) => (
              <div
                className="quiz-page-question"
                key={question.$id}
                id={`question-${pageStart + i}`}
              >
                <p className="quiz-page-question-number">
                  Question {pageStart + i + 1} of {questions.length}
                </p>
                <QuestionCard
                  question={question}
                  selected={answers[question.$id] ?? null}
                  onSelect={(option) =>
                    handleSelectOption(question.$id, option)
                  }
                />
              </div>
            ))}
            <div className="quiz-nav">
              <button
                className="btn btn-secondary"
                disabled={currentPage === 0}
                onClick={() => goToPage(currentPage - 1)}
              >
                Previous {PAGE_SIZE}
              </button>
              {!isLastPage ? (
                <button
                  className="btn btn-primary"
                  onClick={() => goToPage(currentPage + 1)}
                >
                  Next {PAGE_SIZE}
                </button>
              ) : (
                <button
                  className="btn btn-primary"
                  onClick={() => handleSubmit(false)}
                >
                  Submit
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {phase === "submitting" && (
        <div className="container">
          <p>Submitting…</p>
        </div>
      )}

      {phase === "results" && result && (
        <ResultsScreen
          result={result}
          quizTitle={quiz.title}
          quizSlug={quiz.slug}
        />
      )}

      {phase === "error" && (
        <div className="container">
          <div className="card">
            <h2>Something went wrong</h2>
            <p>{errorMessage ?? "Please try again."}</p>
          </div>
        </div>
      )}
    </main>
  );
}
