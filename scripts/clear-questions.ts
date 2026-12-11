// One-off maintenance script: deletes all `questions` documents for a given
// quiz_id, so you can cleanly re-run import-questions.ts without duplicates.
//
// Usage:
//   npm run clear-questions -- --quiz-id=<id>            -- dry run (lists what WOULD be deleted)
//   npm run clear-questions -- --quiz-id=<id> --yes       -- actually deletes
//
// Requires the same .env.local as the rest of the app (APPWRITE_ENDPOINT,
// APPWRITE_PROJECT_ID, APPWRITE_DATABASE_ID, APPWRITE_API_KEY).

import { Client, Databases, Query } from "node-appwrite";

const DATABASE_ID = process.env.APPWRITE_DATABASE_ID ?? "main";
const QUESTIONS_COLLECTION = "questions";
const DRY_RUN = !process.argv.includes("--yes");

function parseArgs(argv: string[]): { quizId?: string } {
  const out: { quizId?: string } = {};
  for (const arg of argv) {
    if (arg.startsWith("--quiz-id=")) out.quizId = arg.split("=")[1];
  }
  return out;
}

function getClient(): Client {
  const endpoint = process.env.APPWRITE_ENDPOINT;
  const project = process.env.APPWRITE_PROJECT_ID;
  const key = process.env.APPWRITE_API_KEY;
  if (!endpoint || !project || !key) {
    throw new Error(
      "Missing APPWRITE_ENDPOINT / APPWRITE_PROJECT_ID / APPWRITE_API_KEY in .env.local",
    );
  }
  return new Client().setEndpoint(endpoint).setProject(project).setKey(key);
}

async function main() {
  const { quizId } = parseArgs(process.argv.slice(2));
  if (!quizId) {
    console.error("Usage: npm run clear-questions -- --quiz-id=<id> [--yes]");
    process.exit(1);
  }

  console.log(
    DRY_RUN
      ? "DRY RUN — nothing will be deleted. Re-run with --yes to actually apply."
      : "LIVE RUN — deleting for real.",
  );

  const db = new Databases(getClient());

  let deleted = 0;
  let listed = 0;
  let cursor: string | undefined;

  while (true) {
    const queries = [
      Query.equal("quiz_id", quizId),
      Query.limit(100),
    ];
    if (DRY_RUN && cursor) queries.push(Query.cursorAfter(cursor));

    const page = await db.listDocuments(DATABASE_ID, QUESTIONS_COLLECTION, queries);
    if (page.documents.length === 0) break;

    for (const doc of page.documents) {
      if (DRY_RUN) {
        console.log(
          `[dry run] would delete question ${doc.$id} (order=${(doc as any).order}, has_e=${"option_e" in doc && !!(doc as any).option_e})`,
        );
        listed++;
      } else {
        await db.deleteDocument(DATABASE_ID, QUESTIONS_COLLECTION, doc.$id);
        deleted++;
      }
    }

    if (DRY_RUN) {
      cursor = page.documents[page.documents.length - 1].$id;
      if (page.documents.length < 100) break;
    }
    // live run: loop again with no cursor — deleted docs are gone, so the
    // next "top" page naturally returns the next batch of survivors.
  }

  console.log(
    DRY_RUN
      ? listed === 0
        ? "No questions found for that quiz_id — already clean."
        : `[dry run] would delete ${listed} question(s) total (listed above).`
      : `Deleted ${deleted} question(s) for quiz_id=${quizId}.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
