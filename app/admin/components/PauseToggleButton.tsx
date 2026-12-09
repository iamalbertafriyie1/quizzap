"use client";

// One-click pause/resume for an already-published quiz. Deliberately a
// single PATCH against is_paused only (never touches is_published), so
// this can't accidentally un-publish a draft or publish one early — it's
// the "stop the live quiz right now" control, nothing else.
//
// Disabled for an unpublished quiz: pausing only means something against a
// quiz that's actually open for attempts (see lib/quizAvailability.ts).

import { useState } from "react";
import { useRouter } from "next/navigation";

export interface PauseToggleButtonProps {
  quizId: string;
  isPublished: boolean;
  isPaused: boolean;
}

export default function PauseToggleButton({
  quizId,
  isPublished,
  isPaused,
}: PauseToggleButtonProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  async function toggle() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/quizzes/${quizId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_paused: !isPaused }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!isPublished) {
    return (
      <span className="pause-toggle-disabled" title="Publish the quiz first">
        —
      </span>
    );
  }

  return (
    <button
      type="button"
      className={`btn btn-sm ${isPaused ? "btn-primary" : "btn-secondary"}`}
      onClick={toggle}
      disabled={submitting}
    >
      {submitting ? "…" : isPaused ? "Resume" : "Pause"}
    </button>
  );
}
