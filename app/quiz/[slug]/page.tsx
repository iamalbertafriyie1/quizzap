// Public, student-facing take-quiz page. Orchestrates the whole student
// flow: terms -> name/email -> timed questions -> /api/submit-attempt -> results.
// See docs/quiz-platform-decisions.md section 4.1.
//
// This file stays a Server Component so the quiz lookup happens server-side
// (no client-visible round trip, and a clean notFound() for bad slugs). All
// interactive state lives in QuizFlow, a Client Component.

import { notFound } from "next/navigation";
import { getQuizBySlug } from "@/lib/appwrite/collections";
import { getQuizAvailability } from "@/lib/quizAvailability";
import QuizFlow from "./QuizFlow";

// Always look up the quiz live — never statically cached at build time.
export const dynamic = "force-dynamic";

interface QuizPageProps {
  params: Promise<{ slug: string }>;
}

export default async function QuizPage({ params }: QuizPageProps) {
  const { slug } = await params;
  const quiz = await getQuizBySlug(slug);

  // A genuinely unknown slug is still a 404. A draft or paused quiz is
  // not — every quiz is reachable at its own link now, and QuizFlow shows
  // the right not-open/paused message instead of a generic not-found,
  // matching the public home page's "visible to everyone, attemptable
  // only to those allowed" model (see lib/quizAvailability.ts).
  if (!quiz) {
    notFound();
  }

  return <QuizFlow quiz={quiz} availability={getQuizAvailability(quiz)} />;
}
