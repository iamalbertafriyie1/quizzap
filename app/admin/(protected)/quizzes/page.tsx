// Full list of quizzes (published and draft), with a link to create a new one.

import Link from "next/link";
import QuizTable from "../../components/QuizTable";
import { listQuizzes } from "@/lib/appwrite/collections";

export default async function AdminQuizzesPage() {
  const quizzes = await listQuizzes();

  return (
    <section>
      <nav className="breadcrumb">
        <Link href="/admin">Dashboard</Link>
        <span>/</span>
        <span className="breadcrumb-current">Quizzes</span>
      </nav>

      <div className="admin-page-header">
        <h1>Quizzes</h1>
        <div className="admin-page-actions">
          <Link href="/admin/quizzes/new" className="btn btn-primary">
            New quiz
          </Link>
        </div>
      </div>

      <QuizTable quizzes={quizzes} />
    </section>
  );
}
