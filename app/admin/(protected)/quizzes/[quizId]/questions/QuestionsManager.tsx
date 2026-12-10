"use client";

// Client-side list + add/edit/delete UI for one quiz's question bank.
// Receives the initial server-fetched list, then manages it in state so
// adds/edits/deletes reflect immediately without a full page reload.

import { useRef, useState } from "react";
import type { Question } from "@/types/index";
import QuestionForm from "@/app/admin/components/QuestionForm";

export interface QuestionsManagerProps {
  quizId: string;
  initialQuestions: Question[];
}

export default function QuestionsManager({
  quizId,
  initialQuestions,
}: QuestionsManagerProps) {
  const [questions, setQuestions] = useState<Question[]>(
    [...initialQuestions].sort((a, b) => a.order - b.order)
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleSaved(question: Question) {
    setQuestions((prev) => {
      const exists = prev.some((q) => q.$id === question.$id);
      const next = exists
        ? prev.map((q) => (q.$id === question.$id ? question : q))
        : [...prev, question];
      return next.sort((a, b) => a.order - b.order);
    });
    setEditingId(null);
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this question? This cannot be undone.")) {
      return;
    }
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/questions?id=${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setQuestions((prev) => prev.filter((q) => q.$id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportMessage(null);
    setImporting(true);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const body = Array.isArray(parsed)
        ? { quiz_id: quizId, questions: parsed }
        : { quiz_id: quizId, questions: parsed.questions };

      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setImportError(data?.error ?? "Import failed.");
        return;
      }

      setImportMessage(
        `Imported ${data.imported} of ${data.requested} question(s).` +
          (data.skipped ? ` ${data.skipped} skipped (invalid).` : "")
      );

      // The import route only returns counts, so refetch the full list to
      // pick up the newly created questions.
      const listRes = await fetch(
        `/api/admin/questions?quiz_id=${quizId}`
      );
      if (listRes.ok) {
        const listData: { questions: Question[] } = await listRes.json();
        setQuestions([...listData.questions].sort((a, b) => a.order - b.order));
      }
    } catch {
      setImportError("Couldn't read that file. Is it valid JSON?");
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  const editing = questions.find((q) => q.$id === editingId) ?? null;

  return (
    <div>
      <div className="question-form-card">
        <h2>Bulk import</h2>
        <p className="admin-empty">
          Upload a JSON file of legacy-format questions ({"{"}question,
          options: {"{"}A,B,C,D,E{"}"}, correct, explanation, source{"}"}) to
          append them to this quiz. D, E and source are optional — a bank
          can mix 4- and 5-option questions.
        </p>
        {importError && <p role="alert">{importError}</p>}
        {importMessage && <p className="admin-empty">{importMessage}</p>}
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          onChange={handleImportFile}
          disabled={importing}
        />
      </div>

      <QuestionForm
        quizId={quizId}
        nextOrder={questions.length}
        editing={editing}
        onSaved={handleSaved}
        onCancel={() => setEditingId(null)}
      />

      {questions.length === 0 ? (
        <p className="admin-empty">No questions yet. Add the first one above.</p>
      ) : (
        <div className="question-list">
          {questions.map((q, i) => (
            <div className="question-list-item" key={q.$id}>
              <div className="question-list-item-head">
                <p className="question-list-item-text">
                  {i + 1}. {q.question_text}
                  {q.source && (
                    <span className="question-list-item-source">
                      {" "}
                      [{q.source}]
                    </span>
                  )}
                </p>
                <div className="question-list-item-actions">
                  <button type="button" onClick={() => setEditingId(q.$id)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-link-danger"
                    onClick={() => handleDelete(q.$id)}
                    disabled={deletingId === q.$id}
                  >
                    {deletingId === q.$id ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </div>
              <ol className="question-list-options" type="A">
                {(["A", "B", "C", "D", "E"] as const)
                  .map((key) => ({
                    key,
                    text: {
                      A: q.option_a,
                      B: q.option_b,
                      C: q.option_c,
                      D: q.option_d,
                      E: q.option_e,
                    }[key],
                  }))
                  // D/E are optional — only render a letter that actually
                  // has text, so 4-option questions don't show a blank "D".
                  .filter(({ text }) => !!text)
                  .map(({ key, text }) => {
                    const isCorrect = q.correct_option === key;
                    return (
                      <li key={key} className={isCorrect ? "is-correct" : ""}>
                        {text}
                        {isCorrect ? " ✓" : ""}
                      </li>
                    );
                  })}
              </ol>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
