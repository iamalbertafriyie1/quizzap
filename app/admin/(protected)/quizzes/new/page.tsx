"use client";

// Form to create a new quiz (title, subject, slug, duration). A separate
// route rather than a modal, so it's directly linkable/bookmarkable.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Quiz } from "@/types/index";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function NewQuizPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [isPublished, setIsPublished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Auto-derive the slug from the title until the admin edits it directly —
  // once they've touched the slug field, stop overwriting their choice.
  function handleTitleChange(value: string) {
    setTitle(value);
    if (!slugTouched) {
      setSlug(slugify(value));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/admin/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          subject,
          slug,
          duration_minutes: durationMinutes,
          is_published: isPublished,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.error ?? "Couldn't create the quiz.");
        return;
      }

      const data: { quiz: Quiz } = await res.json();
      router.push(`/admin/quizzes/${data.quiz.$id}`);
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <nav className="breadcrumb">
        <Link href="/admin">Dashboard</Link>
        <span>/</span>
        <Link href="/admin/quizzes">Quizzes</Link>
        <span>/</span>
        <span className="breadcrumb-current">New</span>
      </nav>
      <h1>New Quiz</h1>
      <form onSubmit={handleSubmit}>
        {error && <p role="alert">{error}</p>}
        <label className="field">
          Title
          <input
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            required
          />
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
          <input
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            required
          />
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
        <label className="field field-checkbox">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
          />
          Published
        </label>
        <div className="question-form-actions">
          <button
            className="btn btn-primary"
            type="submit"
            disabled={submitting}
          >
            {submitting ? "Creating…" : "Create quiz"}
          </button>
          <Link className="btn btn-secondary" href="/admin/quizzes">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
