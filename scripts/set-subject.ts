// One-off maintenance script: updates a quiz's `subject` field.
// Safe to run: subject is just a display label, not referenced by
// questions or attempts, so this has no structural side effects.
//
// Usage:
//   npm run set-subject -- --quiz-id=<id> --subject="Mixed"            -- dry run
//   npm run set-subject -- --quiz-id=<id> --subject="Mixed" --yes       -- actually updates
//
// Requires the same .env.local as the rest of the app (APPWRITE_ENDPOINT,
// APPWRITE_PROJECT_ID, APPWRITE_DATABASE_ID, APPWRITE_API_KEY).

import { Client, Databases } from "node-appwrite";

const DATABASE_ID = process.env.APPWRITE_DATABASE_ID ?? "main";
const QUIZZES_COLLECTION = "quizzes";
const DRY_RUN = !process.argv.includes("--yes");

function parseArgs(argv: string[]): { quizId?: string; subject?: string } {
  const out: { quizId?: string; subject?: string } = {};
  for (const arg of argv) {
    if (arg.startsWith("--quiz-id=")) out.quizId = arg.split("=")[1];
    if (arg.startsWith("--subject=")) out.subject = arg.split("=")[1];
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
  const { quizId, subject } = parseArgs(process.argv.slice(2));
  if (!quizId || !subject) {
    console.error(
      'Usage: npm run set-subject -- --quiz-id=<id> --subject="Mixed" [--yes]',
    );
    process.exit(1);
  }

  console.log(
    DRY_RUN
      ? "DRY RUN — nothing will be changed. Re-run with --yes to actually apply."
      : "LIVE RUN — updating subject for real.",
  );

  const db = new Databases(getClient());

  const current = await db.getDocument(DATABASE_ID, QUIZZES_COLLECTION, quizId);
  const oldSubject = (current as any).subject;
  const title = (current as any).title;

  console.log(`Quiz: ${title}  [id: ${quizId}]`);
  console.log(`Current subject: "${oldSubject}"`);
  console.log(`New subject:     "${subject}"`);

  if (DRY_RUN) {
    console.log(
      `\n[dry run] would update subject from "${oldSubject}" to "${subject}". Re-run with --yes to apply.`,
    );
    return;
  }

  await db.updateDocument(DATABASE_ID, QUIZZES_COLLECTION, quizId, {
    subject,
    updated_at: new Date().toISOString(),
  });

  console.log(`\nDone. "${oldSubject}" -> "${subject}"`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
