// Admin dashboard home — overview: list of quizzes with attempt counts
// and average scores at a glance.
//
// Server Component: this route only renders after app/admin/layout.tsx has
// already confirmed a valid admin session, so it's safe to call the
// collections.ts helpers directly instead of round-tripping through
// /api/admin/* (those routes exist for client-side callers like the
// new-quiz form, which can't call server-only code directly).

import Link from "next/link";
import { listAttemptsForQuiz, listQuizzes } from "@/lib/appwrite/collections";
import AvailabilityBadge from "../components/AvailabilityBadge";

async function withStats(quizId: string) {
  // limit: 1000 mirrors the cap collections.ts itself already uses for a
  // single quiz's attempts — fine for a dashboard-glance count; a quiz
  // with more submissions than that needs real pagination, not a bigger
  // number here.
  const attempts = await listAttemptsForQuiz(quizId, { limit: 1000 });
  const count = attempts.length;
  const avgPct =
    count === 0
      ? null
      : attempts.reduce((sum, a) => sum + a.percentage, 0) / count;
  return { count, avgPct };
}

export default async function AdminHomePage() {
  const quizzes = await listQuizzes();
  const stats = await Promise.all(quizzes.map((q) => withStats(q.$id)));

  return (
    <section>
      <div className="admin-page-header">
        <h1>Dashboard</h1>
        <div className="admin-page-actions">
          <Link className="btn btn-secondary" href="/admin/quizzes">
            All quizzes
          </Link>
          <Link className="btn btn-primary" href="/admin/quizzes/new">
            New quiz
          </Link>
        </div>
      </div>
      {quizzes.length === 0 ? (
        <p className="admin-empty">
          No quizzes yet. <Link href="/admin/quizzes/new">Create one</Link>.
        </p>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Subject</th>
              <th>Status</th>
              <th>Attempts</th>
              <th>Avg. score</th>
            </tr>
          </thead>
          <tbody>
            {quizzes.map((q, i) => (
              <tr key={q.$id}>
                <td>
                  <Link href={`/admin/quizzes/${q.$id}`}>{q.title}</Link>
                </td>
                <td>{q.subject}</td>
                <td>
                  <AvailabilityBadge quiz={q} />
                </td>
                <td>{stats[i].count}</td>
                <td>
                  {stats[i].avgPct === null
                    ? "—"
                    : `${stats[i].avgPct!.toFixed(1)}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
