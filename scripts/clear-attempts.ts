// One-off maintenance script: deletes ALL `attempts` documents, across
// EVERY quiz — not scoped by quiz_id or email. This removes every
// recorded quiz attempt in the database, Playwright QA test runs and
// any real student submissions alike.
//
// Usage:
//   npm run clear-attempts                -- dry run (lists what WOULD be deleted)
//   npm run clear-attempts -- --yes        -- actually deletes
//
// Requires the same .env.local as the rest of the app (APPWRITE_ENDPOINT,
// APPWRITE_PROJECT_ID, APPWRITE_DATABASE_ID, APPWRITE_API_KEY).

import { Client, Databases, Query } from "node-appwrite";

const DATABASE_ID = process.env.APPWRITE_DATABASE_ID ?? "main";
const ATTEMPTS_COLLECTION = "attempts";
const DRY_RUN = !process.argv.includes("--yes");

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
  console.log(
    DRY_RUN
      ? "DRY RUN — nothing will be deleted. Re-run with --yes to actually apply."
      : "LIVE RUN — deleting ALL attempts, for every quiz, for real.",
  );

  const db = new Databases(getClient());

  let deleted = 0;
  let listed = 0;
  let cursor: string | undefined;

  while (true) {
    const queries = [Query.limit(100)];
    if (DRY_RUN && cursor) queries.push(Query.cursorAfter(cursor));

    const page = await db.listDocuments(
      DATABASE_ID,
      ATTEMPTS_COLLECTION,
      queries,
    );
    if (page.documents.length === 0) break;

    for (const doc of page.documents) {
      const d = doc as any;
      if (DRY_RUN) {
        console.log(
          `[dry run] would delete attempt ${doc.$id} (quiz_id=${d.quiz_id}, email=${d.student_email}, score=${d.score}/${d.total})`,
        );
        listed++;
      } else {
        await db.deleteDocument(DATABASE_ID, ATTEMPTS_COLLECTION, doc.$id);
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
        ? "No attempts found — already clean."
        : `[dry run] would delete ${listed} attempt(s) total (listed above).`
      : `Deleted ${deleted} attempt(s) across all quizzes.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
