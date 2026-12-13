// One-off maintenance script: renames a quiz's slug.
// Safe to run: questions and attempts are linked by quiz_id ($id), not by
// slug, so this doesn't touch or orphan anything else. The only real
// consequence is that any link using the OLD slug will 404 afterwards —
// there's no redirect/alias, so update any shared links at the same time.
//
// Usage:
//   npm run rename-slug -- --quiz-id=<id> --new-slug=<new-slug>            -- dry run
//   npm run rename-slug -- --quiz-id=<id> --new-slug=<new-slug> --yes       -- actually renames
//
// Requires the same .env.local as the rest of the app (APPWRITE_ENDPOINT,
// APPWRITE_PROJECT_ID, APPWRITE_DATABASE_ID, APPWRITE_API_KEY).

import { Client, Databases, Query } from "node-appwrite";

const DATABASE_ID = process.env.APPWRITE_DATABASE_ID ?? "main";
const QUIZZES_COLLECTION = "quizzes";
const DRY_RUN = !process.argv.includes("--yes");

function parseArgs(argv: string[]): { quizId?: string; newSlug?: string } {
  const out: { quizId?: string; newSlug?: string } = {};
  for (const arg of argv) {
    if (arg.startsWith("--quiz-id=")) out.quizId = arg.split("=")[1];
    if (arg.startsWith("--new-slug=")) out.newSlug = arg.split("=")[1];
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
  const { quizId, newSlug } = parseArgs(process.argv.slice(2));
  if (!quizId || !newSlug) {
    console.error(
      "Usage: npm run rename-slug -- --quiz-id=<id> --new-slug=<new-slug> [--yes]",
    );
    process.exit(1);
  }

  console.log(
    DRY_RUN
      ? "DRY RUN — nothing will be changed. Re-run with --yes to actually apply."
      : "LIVE RUN — renaming slug for real.",
  );

  const db = new Databases(getClient());

  // Fetch current doc so we can show the old slug, and confirm the quiz exists.
  const current = await db.getDocument(DATABASE_ID, QUIZZES_COLLECTION, quizId);
  const oldSlug = (current as any).slug;
  const title = (current as any).title;

  // Check the new slug isn't already taken by a different quiz (unique index
  // would reject it anyway, but this gives a clearer error up front).
  const clash = await db.listDocuments(DATABASE_ID, QUIZZES_COLLECTION, [
    Query.equal("slug", newSlug),
    Query.limit(1),
  ]);
  if (clash.documents.length > 0 && clash.documents[0].$id !== quizId) {
    console.error(
      `Slug "${newSlug}" is already used by another quiz (id: ${clash.documents[0].$id}). Pick a different slug.`,
    );
    process.exit(1);
  }

  console.log(`Quiz: ${title}  [id: ${quizId}]`);
  console.log(`Current slug: ${oldSlug}`);
  console.log(`New slug:     ${newSlug}`);

  if (DRY_RUN) {
    console.log(
      `\n[dry run] would update slug from "${oldSlug}" to "${newSlug}". Re-run with --yes to apply.`,
    );
    return;
  }

  await db.updateDocument(DATABASE_ID, QUIZZES_COLLECTION, quizId, {
    slug: newSlug,
    updated_at: new Date().toISOString(),
  });

  console.log(
    `\nDone. "${oldSlug}" -> "${newSlug}". The OLD link will now 404 — update any shared links to the new one.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
