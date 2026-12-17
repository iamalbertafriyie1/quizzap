// Builds a self-contained, offline-readable HTML snapshot of a quiz
// attempt's results screen, so a student can download it and come back
// later — on any device, without network access — to review corrections
// at their own pace.
//
// Deliberately a plain static document (no JS, no external assets, no
// fonts/CDN fetches): it must still open and render correctly years later,
// offline, from a double-clicked file. Inline <style> mirrors (a subset
// of) app/globals.css's results-related rules so the look is familiar,
// plus a @media print block so "Save as PDF" from the browser's print
// dialog looks reasonable too.
//
// Covers every question (correct and incorrect), matching the
// ResultsScreen's "Question review" — not just the old missed-only view.

import type { ScoringResult } from "@/types";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export interface ExportableQuiz {
  title: string;
  slug: string;
}

export function buildResultsHtml(
  quiz: ExportableQuiz,
  result: ScoringResult,
  exportedAt: Date = new Date(),
): string {
  const reviewHtml = result.review
    .map((m) => {
      const itemClass = m.is_correct
        ? "review-item review-item-correct"
        : "review-item";
      const badgeClass = m.is_correct
        ? "review-badge review-badge-correct"
        : "review-badge";
      const badgeText = m.is_correct ? "Correct" : "Incorrect";
      const yourAnswerHtml = m.is_correct
        ? ""
        : `<p class="your-answer">Your answer: ${escapeHtml(
            m.your_answer ?? "—",
          )}</p>`;
      return `
        <li class="${itemClass}">
          <p class="question-text">
            <span class="${badgeClass}">${badgeText}</span>
            ${escapeHtml(m.question_text)}
          </p>
          ${yourAnswerHtml}
          <p class="correct-answer">Correct answer: ${escapeHtml(
            m.correct_answer,
          )}</p>
          ${
            m.explanation
              ? `<p class="explanation">${escapeHtml(m.explanation)}</p>`
              : ""
          }
        </li>`;
    })
    .join("");

  const timedOutHtml = result.timed_out
    ? `<p><span class="results-timedout">Submitted automatically because time ran out</span></p>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(quiz.title)} — results</title>
<style>
  :root {
    --color-primary: #2563eb;
    --color-text: #0f172a;
    --color-text-muted: #64748b;
    --color-success-surface: #f0fdf4;
    --color-success-700: #15803d;
    --color-error-surface: #fef2f2;
    --color-error-700: #b91c1c;
    --color-warning-surface: #fffbeb;
    --color-warning-600: #d97706;
    --color-bg: #ffffff;
    --color-bg-muted: #f8fafc;
    --radius-sm: 6px;
    --radius-md: 10px;
    --radius-lg: 16px;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 32px 16px 64px;
    background: var(--color-bg-muted);
    color: var(--color-text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
    line-height: 1.5;
  }
  .container { max-width: 720px; margin: 0 auto; }
  .card {
    background: var(--color-bg);
    border-radius: var(--radius-lg);
    padding: 28px 24px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.08);
  }
  .export-meta {
    color: var(--color-text-muted);
    font-size: 0.875rem;
    margin: 0 0 20px;
  }
  h1.quiz-title { font-size: 1.25rem; margin: 0 0 4px; }
  .results-score { font-size: 3rem; font-weight: 800; color: var(--color-primary); }
  .results-percentage { font-size: 1.125rem; color: var(--color-text-muted); margin-bottom: 8px; }
  .results-timedout {
    display: inline-block;
    background: var(--color-warning-surface);
    color: var(--color-warning-600);
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 600;
  }
  h3 { margin-top: 28px; }
  .review-list { list-style: none; margin: 16px 0 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
  .review-item {
    border: 1px solid var(--color-error-surface);
    background: var(--color-error-surface);
    border-radius: var(--radius-md);
    padding: 16px 18px;
  }
  .review-item-correct {
    border-color: var(--color-success-surface);
    background: var(--color-success-surface);
  }
  .review-item .question-text { font-weight: 600; margin-top: 0; }
  .review-item .your-answer { color: var(--color-error-700); }
  .review-item .correct-answer { color: var(--color-success-700); font-weight: 600; }
  .review-item .explanation { color: var(--color-text); opacity: 0.85; }
  .review-badge {
    display: inline-block;
    background: var(--color-error-700);
    color: #fff;
    font-size: 0.75rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.02em;
    padding: 2px 8px;
    border-radius: var(--radius-sm);
    margin-right: 6px;
  }
  .review-badge-correct { background: var(--color-success-700); }
  .footer-note {
    margin-top: 32px;
    font-size: 0.8rem;
    color: var(--color-text-muted);
    text-align: center;
  }
  @media print {
    body { background: #fff; padding: 0; }
    .card { box-shadow: none; }
    .review-item { break-inside: avoid; }
  }
</style>
</head>
<body>
  <div class="container">
    <div class="card">
      <p class="export-meta">Saved from Quizzap for offline review · exported ${escapeHtml(
        formatDate(exportedAt.toISOString()),
      )}</p>
      <h1 class="quiz-title">${escapeHtml(quiz.title)}</h1>
      <div class="results-score">${result.score} / ${result.total}</div>
      <p class="results-percentage">${result.percentage.toFixed(1)}% correct</p>
      ${timedOutHtml}
      <h3>Question review</h3>
      <ul class="review-list">${reviewHtml}</ul>
      <p class="footer-note">This file was generated by Quizzap and works offline — open it anytime, no internet needed.</p>
    </div>
  </div>
</body>
</html>`;
}

export function buildResultsFilename(
  quiz: ExportableQuiz,
  exportedAt: Date = new Date(),
): string {
  const stamp = exportedAt.toISOString().slice(0, 10); // YYYY-MM-DD
  return `${quiz.slug}-results-${stamp}.html`;
}
