// Standalone Node script (run with ts-node, not part of the deployed app)
// that reads existing Gerontology/Gynaecology JSON files and bulk-creates
// `questions` documents via the Appwrite server SDK.
//
// Usage: npm run import-questions -- --quiz-id=<id> --file=<path-to-json>

import { readFileSync } from "fs";
import { getServerDatabases } from "../lib/appwrite/server";
import { DATABASE_ID, COLLECTIONS } from "../lib/appwrite/collections";

interface LegacyQuestion {
  question: string;
  // D and E are optional: a bank can mix 4- and 5-option questions.
  options: { A: string; B: string; C: string; D?: string; E?: string };
  correct: "A" | "B" | "C" | "D" | "E";
  explanation?: string;
}

function parseArgs(argv: string[]): { quizId?: string; file?: string } {
  const out: { quizId?: string; file?: string } = {};
  for (const arg of argv) {
    if (arg.startsWith("--quiz-id=")) out.quizId = arg.split("=")[1];
    if (arg.startsWith("--file=")) out.file = arg.split("=")[1];
  }
  return out;
}

async function main() {
  const { quizId, file } = parseArgs(process.argv.slice(2));

  if (!quizId || !file) {
    console.error(
      "Usage: ts-node scripts/import-questions.ts --quiz-id=<id> --file=<path>",
    );
    process.exit(1);
  }

  const raw = readFileSync(file, "utf-8");
  const legacyQuestions: LegacyQuestion[] = JSON.parse(raw);

  const databases = getServerDatabases();

  let imported = 0;
  for (const [index, q] of legacyQuestions.entries()) {
    await databases.createDocument(
      DATABASE_ID,
      COLLECTIONS.questions,
      "unique()",
      {
        quiz_id: quizId,
        question_text: q.question,
        option_a: q.options.A,
        option_b: q.options.B,
        option_c: q.options.C,
        option_d: q.options.D,
        option_e: q.options.E,
        correct_option: q.correct,
        explanation: q.explanation ?? "",
        order: index + 1,
      },
    );
    imported += 1;
  }

  console.log(`Imported ${imported} questions into quiz ${quizId}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
