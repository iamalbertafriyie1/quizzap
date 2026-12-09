"use client";

// Add/edit form for a single question (text, four options, correct
// option, explanation). Talks to /api/admin/questions itself; the parent
// (QuestionsManager) just tells it what to do when it's done.

import { useState } from "react";
import type { OptionKey, Question } from "@/types/index";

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
  });
  const [correctOption, setCorrectOption] = useState<OptionKey>(
    editing?.correct_option ?? "A"
  );
  const [explanation, setExplanation] = useState(editing?.explanation ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const payload = {
      quiz_id: quizId,
      question_text: questionText,
      option_a: options.A,
      option_b: options.B,
      option_c: options.C,
      option_d: options.D,
      correct_option: correctOption,
      explanation,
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
        setOptions({ A: "", B: "", C: "", D: "" });
        setCorrectOption("A");
        setExplanation("");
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
        {(["A", "B", "C", "D"] as OptionKey[]).map((key) => (
          <label className="field" key={key}>
            Option {key}
            <input
              value={options[key]}
              onChange={(e) =>
                setOptions((prev) => ({ ...prev, [key]: e.target.value }))
              }
              required
            />
          </label>
        ))}
      </div>
      <label className="field">
        Correct option
        <select
          value={correctOption}
          onChange={(e) => setCorrectOption(e.target.value as OptionKey)}
        >
          <option value="A">A</option>
          <option value="B">B</option>
          <option value="C">C</option>
          <option value="D">D</option>
        </select>
      </label>
      <label className="field">
        Explanation (optional, shown after scoring)
        <textarea
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
        />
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
