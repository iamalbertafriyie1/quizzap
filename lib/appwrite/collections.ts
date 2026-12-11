// Centralized collection/database IDs and typed helper functions.
// All API routes should import collection IDs from here rather than
// hard-coding string literals, so a rename only happens in one place.
//
// IMPORTANT: this file calls getServerDatabases(), which uses the private
// Appwrite API key. Never import this file from a Client Component or any
// code that ends up in the browser bundle — server-side (API routes, Server
// Components, scripts) only.

import { ID, Query } from "node-appwrite";
import { getServerDatabases } from "./server";
import type {
  Attempt,
  OptionKey,
  Question,
  QuestionPublic,
  Quiz,
} from "@/types";

export const DATABASE_ID = process.env.APPWRITE_DATABASE_ID ?? "main";

export const COLLECTIONS = {
  quizzes: "quizzes",
  questions: "questions",
  attempts: "attempts",
} as const;

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

// Appwrite document responses carry a bunch of $-prefixed system attributes
// (collection id, permissions, etc.) alongside the ones we declared. These
// narrow a raw document down to our own shape (plus $id) without a runtime
// cost — the fields we didn't ask for are simply never read.
// The Appwrite SDK's document responses are not guaranteed to be plain
// objects (depending on SDK version they can carry a non-Object.prototype
// or class-like shape). Next.js's Server->Client Component boundary rejects
// anything that isn't a plain object, so every doc gets spread into a fresh
// plain object here before being cast to our own types — this also quietly
// drops the handful of $-prefixed Appwrite system fields we don't declare
// in our own types (e.g. $sequence, $permissions, $databaseId,
// $collectionId), keeping only $id/$createdAt/$updatedAt plus our columns.
function asQuiz(doc: Record<string, unknown>): Quiz {
  return { ...doc } as unknown as Quiz;
}

function asQuestion(doc: Record<string, unknown>): Question {
  return { ...doc } as unknown as Question;
}

function asAttemptDoc(doc: Record<string, unknown>): Attempt {
  // `answers` is stored as a JSON-encoded string (see db schema doc) —
  // callers of the public helpers below get it back as a real array.
  return { ...doc } as unknown as Attempt;
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D", "E"];

function stripToPublic(q: Question): QuestionPublic {
  const { correct_option, explanation, ...rest } = q;
  void correct_option;
  void explanation;
  // No per-attempt shuffling is implemented anywhere in the app (see the
  // comment on QuestionPublic in types/index.ts) — option_order is simply
  // the natural order of whichever option letters are actually present on
  // this question (a question may have 4 or 5 options).
  const option_order = OPTION_KEYS.filter((key) => {
    const value = (q as unknown as Record<string, unknown>)[
      `option_${key.toLowerCase()}`
    ];
    return typeof value === "string" && value.length > 0;
  });
  return { ...rest, option_order };
}

// ---------------------------------------------------------------------------
// quizzes
// ---------------------------------------------------------------------------

export async function getQuizBySlug(slug: string): Promise<Quiz | null> {
  const db = getServerDatabases();
  const res = await db.listDocuments(DATABASE_ID, COLLECTIONS.quizzes, [
    Query.equal("slug", slug),
    Query.limit(1),
  ]);
  if (res.documents.length === 0) return null;
  return asQuiz(res.documents[0]);
}

export async function getQuizById(id: string): Promise<Quiz | null> {
  const db = getServerDatabases();
  try {
    const doc = await db.getDocument(DATABASE_ID, COLLECTIONS.quizzes, id);
    return asQuiz(doc);
  } catch {
    // Appwrite throws (404) when the document doesn't exist — normalize to null
    // so callers can use a simple `if (!quiz)` check instead of try/catch.
    return null;
  }
}

export interface ListQuizzesOptions {
  publishedOnly?: boolean;
  subject?: string;
  limit?: number;
  offset?: number;
}

export async function listQuizzes(
  opts: ListQuizzesOptions = {},
): Promise<Quiz[]> {
  const db = getServerDatabases();
  const queries = [
    Query.orderDesc("created_at"),
    Query.limit(opts.limit ?? 100),
    Query.offset(opts.offset ?? 0),
  ];
  if (opts.publishedOnly) queries.push(Query.equal("is_published", true));
  if (opts.subject) queries.push(Query.equal("subject", opts.subject));

  const res = await db.listDocuments(DATABASE_ID, COLLECTIONS.quizzes, queries);
  return res.documents.map(asQuiz);
}

export type CreateQuizInput = Omit<Quiz, "$id" | "created_at" | "updated_at">;

export async function createQuiz(data: CreateQuizInput): Promise<Quiz> {
  const db = getServerDatabases();
  const now = new Date().toISOString();
  const doc = await db.createDocument(
    DATABASE_ID,
    COLLECTIONS.quizzes,
    ID.unique(),
    { ...data, created_at: now, updated_at: now },
  );
  return asQuiz(doc);
}

export type UpdateQuizInput = Partial<
  Omit<Quiz, "$id" | "created_at" | "updated_at">
>;

export async function updateQuiz(
  id: string,
  data: UpdateQuizInput,
): Promise<Quiz> {
  const db = getServerDatabases();
  const doc = await db.updateDocument(DATABASE_ID, COLLECTIONS.quizzes, id, {
    ...data,
    updated_at: new Date().toISOString(),
  });
  return asQuiz(doc);
}

export async function deleteQuiz(id: string): Promise<void> {
  const db = getServerDatabases();
  await db.deleteDocument(DATABASE_ID, COLLECTIONS.quizzes, id);
}

// ---------------------------------------------------------------------------
// questions
// ---------------------------------------------------------------------------

// Full question rows, correct_option and explanation included.
// SERVER-ONLY CALL SITES: admin routes (after requireAdmin()) and
// /api/submit-attempt, which needs correct_option to score. Never return
// the result of this function directly to a non-admin client response —
// use getPublicQuestionsForQuiz() for anything the student's browser sees
// before submission.
export async function getQuestionsForQuiz(quizId: string): Promise<Question[]> {
  const db = getServerDatabases();
  const res = await db.listDocuments(DATABASE_ID, COLLECTIONS.questions, [
    Query.equal("quiz_id", quizId),
    Query.orderAsc("order"),
    Query.limit(1000),
  ]);
  return res.documents.map(asQuestion);
}

// Strips correct_option/explanation at the data layer (not just in the
// route), per the trust-boundary decision in the db schema doc. This is
// the only questions-fetching helper that /api/quiz/[slug]/questions
// should ever call.
export async function getPublicQuestionsForQuiz(
  quizId: string,
): Promise<QuestionPublic[]> {
  const questions = await getQuestionsForQuiz(quizId);
  return questions.map(stripToPublic);
}

export type CreateQuestionInput = Omit<Question, "$id">;

export async function createQuestion(
  data: CreateQuestionInput,
): Promise<Question> {
  const db = getServerDatabases();
  const doc = await db.createDocument(
    DATABASE_ID,
    COLLECTIONS.questions,
    ID.unique(),
    data,
  );
  return asQuestion(doc);
}

export type UpdateQuestionInput = Partial<Omit<Question, "$id" | "quiz_id">>;

export async function updateQuestion(
  id: string,
  data: UpdateQuestionInput,
): Promise<Question> {
  const db = getServerDatabases();
  const doc = await db.updateDocument(
    DATABASE_ID,
    COLLECTIONS.questions,
    id,
    data,
  );
  return asQuestion(doc);
}

export async function deleteQuestion(id: string): Promise<void> {
  const db = getServerDatabases();
  await db.deleteDocument(DATABASE_ID, COLLECTIONS.questions, id);
}

// ---------------------------------------------------------------------------
// attempts
// ---------------------------------------------------------------------------

// `answers` is stored in Appwrite as a JSON string (see db schema doc);
// these helpers do the parse/stringify at the boundary so every other
// layer of the app works with a real (OptionKey | null)[].
function decodeAttempt(doc: Record<string, unknown>): Attempt {
  const raw = asAttemptDoc(doc);
  const answers =
    typeof (raw as unknown as { answers: unknown }).answers === "string"
      ? (JSON.parse(
          (raw as unknown as { answers: string }).answers,
        ) as (OptionKey | null)[])
      : (raw.answers as (OptionKey | null)[]);
  return { ...raw, answers };
}

export type CreateAttemptInput = Omit<Attempt, "$id">;

export async function createAttempt(
  data: CreateAttemptInput,
): Promise<Attempt> {
  const db = getServerDatabases();
  const doc = await db.createDocument(
    DATABASE_ID,
    COLLECTIONS.attempts,
    ID.unique(),
    { ...data, answers: JSON.stringify(data.answers) },
  );
  return decodeAttempt(doc);
}

export interface ListAttemptsOptions {
  limit?: number;
  offset?: number;
  orderDesc?: boolean; // by finished_at; defaults to true (most recent first)
}

export async function listAttemptsForQuiz(
  quizId: string,
  opts: ListAttemptsOptions = {},
): Promise<Attempt[]> {
  const db = getServerDatabases();
  const queries = [
    Query.equal("quiz_id", quizId),
    opts.orderDesc === false
      ? Query.orderAsc("finished_at")
      : Query.orderDesc("finished_at"),
    Query.limit(opts.limit ?? 100),
    Query.offset(opts.offset ?? 0),
  ];
  const res = await db.listDocuments(
    DATABASE_ID,
    COLLECTIONS.attempts,
    queries,
  );
  return res.documents.map(decodeAttempt);
}
