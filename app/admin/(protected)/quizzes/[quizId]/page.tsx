// Single quiz's overview/edit screen — edit its own fields, and links into
// its questions and attempts sub-pages (plus a live preview link once
// published).

import Link from "next/link";
import { notFound } from "next/navigation";
import { getQuizById } from "@/lib/appwrite/collections";
import EditQuizForm from "./EditQuizForm";
import AvailabilityBadge from "../../../components/AvailabilityBadge";
import PauseToggleButton from "../../../components/PauseToggleButton";

interface QuizDetailPageProps {
  params: Promise<{ quizId: string }>;
}

export default async function QuizDetailPage({ params }: QuizDetailPageProps) {
  const { quizId } = await params;
  const quiz = await getQuizById(quizId);
  if (!quiz) {
    notFound();
  }

  return (
    <section>
      <nav className="breadcrumb">
        <Link href="/admin">Dashboard</Link>
        <span>/</span>
        <Link href="/admin/quizzes">Quizzes</Link>
        <span>/</span>
        <span className="breadcrumb-current">{quiz.title}</span>
      </nav>

      <div className="admin-page-header">
        <h1>
          {quiz.title} <AvailabilityBadge quiz={quiz} />
        </h1>
        <div className="admin-page-actions">
          <PauseToggleButton
            quizId={quiz.$id}
            isPublished={quiz.is_published}
            isPaused={quiz.is_paused}
          />
          <Link
            className="btn btn-secondary"
            href={`/admin/quizzes/${quiz.$id}/questions`}
          >
            Manage questions
          </Link>
          <Link
            className="btn btn-secondary"
            href={`/admin/quizzes/${quiz.$id}/attempts`}
          >
            View attempts
          </Link>
          {quiz.is_published && (
            <Link
              className="btn btn-secondary"
              href={`/quiz/${quiz.slug}`}
              target="_blank"
              rel="noreferrer"
            >
              Preview live ↗
            </Link>
          )}
        </div>
      </div>

      <EditQuizForm quiz={quiz} />
    </section>
  );
}
