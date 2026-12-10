"use client";

// Add/edit form for a single question (text, 4-5 options, correct option,
// explanation, admin-only source tag). Talks to /api/admin/questions
// itself; the parent (QuestionsManager) just tells it what to do when
// it's done.
//
// Option D and E are optional — a question can have 4 or 5 options. The
// "Correct option" dropdown only lists letters that currently have
// non-empty text, so it's impossible to save a correct_option that
// doesn't point at a real option.

import { useState } from "react";
import type { OptionKey, Question } from "@/types/index";

// All five possible slots, in order. Which ones are actually shown as
// required vs. optional is driven by ALL_OPTION_KEYS, not a fixed count.
const ALL_OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D", "E"];
// A and B and C are the only mandatory slots; D and E are extra options.
const REQUIRED_OPTION_KEYS: OptionKey[] = ["A", "B", "C"];

export interface QuestionFormProps {
  quizId: string;
  nextOrder: number;
  editing?: Question | null;
  onSaved: (question: Question) => void;
  onCancel?: () => void;
}

export default function QuestionForm({
  quizId,
  nextOrder,
  editing,
  onSaved,
  onCancel,
}: QuestionFormProps) {
  const [questionText, setQuestionText] = useState(
    editing?.question_text ?? ""
  );
  const [options, setOptions] = useState({
    A: editing?.option_a ?? "",
    B: editing?.option_b ?? "",
    C: editing?.option_c ?? "",
    D: editing?.option_d ?? "",
    E: editing?.option_e ?? "",
  });
  const [correctOption, setCorrectOption] = useState<OptionKey>(
    editing?.correct_option ?? "A"
  );
  const [explanation, setExplanation] = useState(editing?.explanation ?? "");
  const [source, setSource] = useState(editing?.source ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Letters with real text in them right now — used both to populate the
  // "Correct option" dropdown and to keep correctOption valid as the admin
  // types/clears options.
  const filledKeys = ALL_OPTION_KEYS.filter((key) => options[key].trim() !== "");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!filledKeys.includes(correctOption)) {
      setError(
        "Correct option must be one of the options you've filled in."
      );
      return;
    }

    setSubmitting(true);

    const payload = {
      quiz_id: quizId,
      question_text: questionText,
      option_a: options.A,
      option_b: options.B,
      option_c: options.C,
      // Send D/E as undefined rather than "" when left blank, so a
      // 4-option question doesn't save an empty-string 5th option.
      option_d: options.D.trim() === "" ? undefined : options.D,
      option_e: options.E.trim() === "" ? undefined : options.E,
      correct_option: correctOption,
      explanation,
      source: source.trim() === "" ? undefined : source,
      order: editing?.order ?? nextOrder,
    };

    try {
      const res = editing
        ? await fetch("/api/admin/questions", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: editing.$id, ...payload }),
          })
        : await fetch("/api/admin/questions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.error ?? "Couldn't save this question.");
        return;
      }

      const data: { question: Question } = await res.json();
      onSaved(data.question);
      if (!editing) {
        setQuestionText("");
        setOptions({ A: "", B: "", C: "", D: "", E: "" });
        setCorrectOption("A");
        setExplanation("");
        setSource("");
      }
    } catch {
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="question-form-card">
      <h2>{editing ? "Edit question" : "Add a question"}</h2>
      {error && <p role="alert">{error}</p>}
      <label className="field">
        Question
        <textarea
          value={questionText}
          onChange={(e) => setQuestionText(e.target.value)}
          required
        />
      </label>
      <div className="question-form-options">
        {ALL_OPTION_KEYS.map((key) => (
          <label className="field" key={key}>
            Option {key}
            {!REQUIRED_OPTION_KEYS.includes(key) && " (optional)"}
            <input
              value={options[key]}
              onChange={(e) =>
                setOptions((prev) => ({ ...prev, [key]: e.target.value }))
              }
              required={REQUIRED_OPTION_KEYS.includes(key)}
            />
          </label>
        ))}
      </div>
      <label className="field">
        Correct option
        <select
          value={filledKeys.includes(correctOption) ? correctOption : ""}
          onChange={(e) => setCorrectOption(e.target.value as OptionKey)}
        >
          {!filledKeys.includes(correctOption) && (
            <option value="" disabled>
              Select…
            </option>
          )}
          {filledKeys.map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Explanation (optional, shown after scoring)
        <textarea
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
        />
      </label>
      <label className="field">
        Source (optional, admin-only — e.g. &quot;MDC&quot;, &quot;STG&quot;)
        <input value={source} onChange={(e) => setSource(e.target.value)} />
      </label>
      <div className="question-form-actions">
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting
            ? "Saving…"
            : editing
              ? "Save question"
              : "Add question"}
        </button>
        {editing && onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
