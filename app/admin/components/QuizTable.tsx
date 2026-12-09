// Reusable table for listing quizzes.

import Link from "next/link";
import type { Quiz } from "@/types/index";
import AvailabilityBadge from "./AvailabilityBadge";
import PauseToggleButton from "./PauseToggleButton";

export interface QuizTableProps {
  quizzes: Quiz[];
}

export default function QuizTable({ quizzes }: QuizTableProps) {
  if (quizzes.length === 0) {
    return <p className="admin-empty">No quizzes yet.</p>;
  }

  return (
    <div className="admin-table-scroll">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Subject</th>
            <th>Status</th>
            <th>Live control</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {quizzes.map((q) => (
            <tr key={q.$id}>
              <td>
                <Link href={`/admin/quizzes/${q.$id}`}>{q.title}</Link>
              </td>
              <td>{q.subject}</td>
              <td>
                <AvailabilityBadge quiz={q} />
              </td>
              <td>
                <PauseToggleButton
                  quizId={q.$id}
                  isPublished={q.is_published}
                  isPaused={q.is_paused}
                />
              </td>
              <td>
                <Link href={`/admin/quizzes/${q.$id}/questions`}>
                  Questions
                </Link>
                {" · "}
                <Link href={`/admin/quizzes/${q.$id}/attempts`}>
                  Attempts
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
