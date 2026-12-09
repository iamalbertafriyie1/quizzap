"use client";

// Edit form for a single quiz's own fields (title/subject/slug/duration/
// publish/pass threshold), plus the destructive delete action. Lives
// alongside page.tsx (a Server Component) since it needs interactive state.

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Quiz } from "@/types/index";

export interface EditQuizFormProps {
  quiz: Quiz;
}

export default function EditQuizForm({ quiz }: EditQuizFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(quiz.title);
  const [subject, setSubject] = useState(quiz.subject);
  const [slug, setSlug] = useState(quiz.slug);
  const [durationMinutes, setDurationMinutes] = useState(
    quiz.duration_minutes
  );
  const [isPublished, setIsPublished] = useState(quiz.is_published);
  const [isPaused, setIsPaused] = useState(quiz.is_paused);
  const [passThreshold, setPassThreshold] = useState(
    quiz.pass_threshold_pct ?? ""
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/quizzes/${quiz.$id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          subject,
          slug,
          duration_minutes: durationMinutes,
          is_published: isPublished,
          is_paused: isPaused,
          pass_threshold_pct:
            passThreshold === "" ? null : Number(passThreshold),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.error ?? "Couldn't save changes.");
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (
      !window.confirm(
        `Delete "${quiz.title}"? This cannot be undone and its questions/attempts will be orphaned.`
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/quizzes/${quiz.$id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        setError("Couldn't delete this quiz.");
        return;
      }
      router.push("/admin/quizzes");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="question-form-card">
      {error && <p role="alert">{error}</p>}
      {saved && <p className="admin-empty">Saved.</p>}
      <label className="field">
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} required />
      </label>
      <label className="field">
        Subject
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          required
        />
      </label>
      <label className="field">
        Slug
        <input value={slug} onChange={(e) => setSlug(e.target.value)} required />
      </label>
      <label className="field">
        Duration (minutes)
        <input
          type="number"
          min={1}
          value={durationMinutes}
          onChange={(e) => setDurationMinutes(Number(e.target.value))}
          required
        />
      </label>
      <label className="field">
        Pass threshold (%, optional)
        <input
          type="number"
          min={0}
          max={100}
          value={passThreshold}
          onChange={(e) => setPassThreshold(e.target.value)}
        />
      </label>
      <label className="field field-checkbox">
        <input
          type="checkbox"
          checked={isPublished}
          onChange={(e) => setIsPublished(e.target.checked)}
        />
        Published
      </label>
      <label className="field field-checkbox">
        <input
          type="checkbox"
          checked={isPaused}
          onChange={(e) => setIsPaused(e.target.checked)}
        />
        Paused, which temporarily blocks attempts without un-publishing
      </label>
      <div className="question-form-actions">
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={handleDelete}
          disabled={deleting}
        >
          {deleting ? "Deleting…" : "Delete quiz"}
        </button>
      </div>
    </form>
  );
}
