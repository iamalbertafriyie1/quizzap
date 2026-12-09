// One-off maintenance script: wipes all quiz attempts and deletes every
// Appwrite user carrying the "admin" label, so you can recreate admin
// accounts from scratch.
//
// Leaves quizzes and questions (and their is_published/is_paused flags)
// completely untouched — only the `attempts` collection and admin-labelled
// users are affected.
//
// Usage:
//   npm run reset-fresh            -- dry run (lists what WOULD be deleted)
//   npm run reset-fresh -- --yes    -- actually deletes
//
// Requires the same .env.local as the rest of the app (APPWRITE_ENDPOINT,
// APPWRITE_PROJECT_ID, APPWRITE_DATABASE_ID, APPWRITE_API_KEY). The API key
// must have scopes: databases.read, databases.write, users.read, users.write.

import { Client, Databases, Users, Query } from "node-appwrite";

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

async function wipeAttempts(db: Databases) {
  console.log("\n--- Attempts ---");
  let deleted = 0;
  let listed = 0;

  // In a live run, deleting documents shrinks the collection, so re-querying
  // from the top (no offset) each time naturally converges to an empty page.
  // In a dry run nothing is deleted, so that same approach would loop
  // forever re-listing the same page — instead page forward with Query.cursorAfter
  // and stop once we've seen every document exactly once.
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
      if (DRY_RUN) {
        console.log(
          `[dry run] would delete attempt ${doc.$id} (quiz_id=${(doc as any).quiz_id}, student=${(doc as any).student_email})`,
        );
        listed++;
      } else {
        await db.deleteDocument(DATABASE_ID, ATTEMPTS_COLLECTION, doc.$id);
        deleted++;
      }
    }

    if (DRY_RUN) {
      cursor = page.documents[page.documents.length - 1].$id;
      if (page.documents.length < 100) break; // last page
    }
    // live run: loop again with no cursor — deleted docs are gone, so the
    // next "top" page is naturally the next batch of survivors.
  }

  console.log(
    DRY_RUN
      ? listed === 0
        ? "No attempts found — already clean."
        : `[dry run] would delete ${listed} attempt(s) total (listed above).`
      : `Deleted ${deleted} attempt(s).`,
  );
}

async function wipeAdmins(users: Users) {
  console.log("\n--- Admin users ---");
  const page = await users.list([Query.limit(100)]);
  const admins = page.users.filter(
    (u) => Array.isArray(u.labels) && u.labels.includes("admin"),
  );

  if (admins.length === 0) {
    console.log("No admin-labelled users found.");
    return;
  }

  for (const admin of admins) {
    if (DRY_RUN) {
      console.log(
        `[dry run] would delete admin user ${admin.$id} (${admin.email})`,
      );
    } else {
      await users.delete(admin.$id);
      console.log(`Deleted admin user ${admin.$id} (${admin.email}).`);
    }
  }
}

async function main() {
  console.log(
    DRY_RUN
      ? "DRY RUN — nothing will be deleted. Re-run with --yes to actually apply."
      : "LIVE RUN — deleting for real.",
  );

  const client = getClient();
  const db = new Databases(client);
  const users = new Users(client);

  await wipeAttempts(db);
  await wipeAdmins(users);

  console.log(
    DRY_RUN
      ? "\nDry run complete. Review the list above, then run with --yes to apply."
      : "\nDone. Create a new admin user in the Appwrite console (or via the Users API) and give it the 'admin' label before logging in again.",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
