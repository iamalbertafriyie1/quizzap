// scripts/diagnose-quiz.ts
// READ-ONLY diagnostic. Does not create, update, or delete anything.
//
// Fetches a quiz by slug and prints:
//   - total question count
//   - whether `order` values are unique / contiguous 1..N (duplicates or
//     gaps are the classic signature of a double-import)
//   - the first 3 questions' text, in live order, so you can eyeball them
//     against the JSON file's first 3 entries
//
// Usage:
//   npm run diagnose-quiz -- --slug=gynaecology-120-practice

import {
  getQuizBySlug,
  getQuestionsForQuiz,
} from "../lib/appwrite/collections";

function parseArgs(): { slug?: string } {
  const out: { slug?: string } = {};
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--slug=")) out.slug = arg.split("=")[1];
  }
  return out;
}

async function main() {
  const { slug } = parseArgs();
  if (!slug) {
    console.error("Usage: npm run diagnose-quiz -- --slug=<quiz-slug>");
    process.exit(1);
  }

  const quiz = await getQuizBySlug(slug);
  if (!quiz) {
    console.error(`No quiz found with slug "${slug}".`);
    process.exit(1);
  }

  console.log(`\nQuiz: ${quiz.title ?? "(untitled)"}  [id: ${quiz.$id}]`);
  console.log(`Published: ${quiz.is_published}  Paused: ${quiz.is_paused}`);

  const questions = await getQuestionsForQuiz(quiz.$id);
  console.log(`\nTotal questions in DB: ${questions.length}`);

  const orders = questions.map((q: any) => q.order);
  const uniqueOrders = new Set(orders);
  console.log(`Unique "order" values: ${uniqueOrders.size}`);
  if (uniqueOrders.size !== orders.length) {
    console.log(
      `⚠️  DUPLICATE "order" values detected — ${orders.length - uniqueOrders.size} repeat(s). This is the classic signature of importing the same quiz twice without clearing first.`,
    );
  }

  const sortedUnique = [...uniqueOrders].sort((a, b) => a - b);
  const expectedContiguous =
    sortedUnique.length > 0 &&
    sortedUnique[0] === 1 &&
    sortedUnique[sortedUnique.length - 1] === sortedUnique.length;
  if (!expectedContiguous) {
    console.log(
      `⚠️  "order" values are not a clean contiguous 1..${sortedUnique.length} range. Min=${sortedUnique[0]}, Max=${sortedUnique[sortedUnique.length - 1]}.`,
    );
  }

  console.log(`\nFirst 3 questions, in live DB order (orderAsc("order")):`);
  questions.slice(0, 3).forEach((q: any, i: number) => {
    console.log(`  [order=${q.order}] Q${i + 1}: ${q.question_text}`);
    console.log(
      `    A) ${q.option_a}  B) ${q.option_b}  C) ${q.option_c}${q.option_d ? `  D) ${q.option_d}` : ""}`,
    );
    console.log(`    correct_option: ${q.correct_option}`);
  });

  console.log(
    `\nCompare the three question texts above against your JSON file's first 3 entries (question[0], question[1], question[2]) to confirm they match 1:1.`,
  );

  const nullCount = questions.filter(
    (q: any) => q.correct_option == null,
  ).length;
  if (nullCount > 0) {
    console.log(
      `\n⚠️  ${nullCount} of ${questions.length} questions have a null correct_option. Scoring for those questions can never register as correct.`,
    );
  } else {
    console.log(
      `\n✓ All ${questions.length} questions have a non-null correct_option.`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
