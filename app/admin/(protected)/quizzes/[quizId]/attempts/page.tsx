// The "View submissions" replacement — a sortable/filterable table of
// every attempt for this quiz, with a CSV export button.

import Link from "next/link";
import AttemptsTable from "@/app/admin/components/AttemptsTable";
import ExportCsvButton from "@/app/admin/components/ExportCsvButton";
import { getQuizById, listAttemptsForQuiz } from "@/lib/appwrite/collections";

interface AttemptsPageProps {
  params: Promise<{ quizId: string }>;
}

export default async function AttemptsPage({ params }: AttemptsPageProps) {
  const { quizId } = await params;
  const [quiz, attempts] = await Promise.all([
    getQuizById(quizId),
    listAttemptsForQuiz(quizId, { limit: 1000 }),
  ]);

  return (
    <section>
      <nav className="breadcrumb">
        <Link href="/admin">Dashboard</Link>
        <span>/</span>
        <Link href="/admin/quizzes">Quizzes</Link>
        <span>/</span>
        {quiz ? (
          <Link href={`/admin/quizzes/${quiz.$id}`}>{quiz.title}</Link>
        ) : (
          <span>{quizId}</span>
        )}
        <span>/</span>
        <span className="breadcrumb-current">Attempts</span>
      </nav>

      <div className="admin-page-header">
        <h1>Attempts for {quiz ? quiz.title : quizId}</h1>
        <div className="admin-page-actions">
          <ExportCsvButton attempts={attempts} />
          {quiz && (
            <Link
              className="btn btn-secondary"
              href={`/admin/quizzes/${quiz.$id}`}
            >
              Back to quiz
            </Link>
          )}
        </div>
      </div>

      {attempts.length === 0 ? (
        <p className="admin-empty">No attempts yet.</p>
      ) : (
        <AttemptsTable attempts={attempts} />
      )}
    </section>
  );
}
