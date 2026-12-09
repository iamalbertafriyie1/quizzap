// Manage the question bank for one quiz — list, add, edit, delete.

import Link from "next/link";
import { notFound } from "next/navigation";
import { getQuestionsForQuiz, getQuizById } from "@/lib/appwrite/collections";
import QuestionsManager from "./QuestionsManager";

interface QuizQuestionsPageProps {
  params: Promise<{ quizId: string }>;
}

export default async function QuizQuestionsPage({
  params,
}: QuizQuestionsPageProps) {
  const { quizId } = await params;
  const quiz = await getQuizById(quizId);
  if (!quiz) {
    notFound();
  }
  const questions = await getQuestionsForQuiz(quizId);

  return (
    <section>
      <nav className="breadcrumb">
        <Link href="/admin">Dashboard</Link>
        <span>/</span>
        <Link href="/admin/quizzes">Quizzes</Link>
        <span>/</span>
        <Link href={`/admin/quizzes/${quiz.$id}`}>{quiz.title}</Link>
        <span>/</span>
        <span className="breadcrumb-current">Questions</span>
      </nav>

      <div className="admin-page-header">
        <h1>Questions for {quiz.title}</h1>
        <div className="admin-page-actions">
          <Link className="btn btn-secondary" href={`/admin/quizzes/${quiz.$id}`}>
            Back to quiz
          </Link>
        </div>
      </div>

      <QuestionsManager quizId={quiz.$id} initialQuestions={questions} />
    </section>
  );
}
