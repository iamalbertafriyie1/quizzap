// Standalone Node script (run with ts-node, not part of the deployed app) —
// creates a quiz (if one with this slug doesn't already exist) and imports
// its full question bank in one step. Combines what the admin UI's "New
// Quiz" form and scripts/import-questions.ts each do separately, for
// bulk-loading a question bank you already have in the legacy JSON shape
// ({ question, options: {A,B,C,D}, correct, explanation }) — exactly what
// lib/validation.ts / the docx answer-key parsing produces.
//
// Idempotent on slug: running this twice for the same --slug reuses the
// existing quiz and APPENDS the file's questions after whatever is already
// there (createQuestion-ordering, same as /api/admin/import) rather than
// creating a duplicate quiz or clobbering existing questions. If you need
// to re-import cleanly, delete the quiz's questions first (admin UI) or
// use a fresh --slug.
//
// New quizzes are created unpublished and unpaused (is_published: false,
// is_paused: false) — flip is_published on from the admin dashboard once
// you've spot-checked the imported questions, per the normal
// draft -> publish -> (pause if needed) flow the rest of the app uses.
//
// Usage:
//   npm run seed-quiz -- \
//     --title="Gerontology & Home-Based Nursing" \
//     --subject="Gerontology" \
//     --slug="gerontology-120" \
//     --duration=90 \
//     --file=data/gerontology-questions.json

import { readFileSync } from "fs";
import {
  createQuestion,
  createQuiz,
  getQuestionsForQuiz,
  getQuizBySlug,
} from "../lib/appwrite/collections";

interface LegacyQuestion {
  question: string;
  // D and E are optional: a bank can mix 4- and 5-option questions.
  options: { A: string; B: string; C: string; D?: string; E?: string };
  correct: "A" | "B" | "C" | "D" | "E";
  explanation?: string;
}

interface Args {
  title?: string;
  subject?: string;
  slug?: string;
  duration?: string;
  file?: string;
}

function parseArgs(argv: string[]): Args {
  const out: Args = {};
  for (const arg of argv) {
    const m = arg.match(/^--([a-z]+)=(.*)$/);
    if (m) (out as Record<string, string>)[m[1]] = m[2];
  }
  return out;
}

function isLegacyQuestion(q: unknown): q is LegacyQuestion {
  if (typeof q !== "object" || q === null) return false;
  const r = q as Record<string, unknown>;
  if (typeof r.question !== "string") return false;
  if (!["A", "B", "C", "D", "E"].includes(r.correct as string)) return false;
  const opts = r.options as Record<string, unknown> | undefined;
  return (
    !!opts &&
    typeof opts.A === "string" &&
    typeof opts.B === "string" &&
    typeof opts.C === "string" &&
    (opts.D === undefined || typeof opts.D === "string") &&
    (opts.E === undefined || typeof opts.E === "string")
  );
}

async function main() {
  const { title, subject, slug, duration, file } = parseArgs(
    process.argv.slice(2),
  );

  if (!title || !subject || !slug || !duration || !file) {
    console.error(
      "Usage: npm run seed-quiz -- --title=<t> --subject=<s> --slug=<slug> --duration=<minutes> --file=<path-to-json>",
    );
    process.exit(1);
  }

  const raw = readFileSync(file, "utf-8");
  const parsed: unknown[] = JSON.parse(raw);
  const questions = parsed.filter(isLegacyQuestion);
  if (questions.length !== parsed.length) {
    console.warn(
      `Warning: ${parsed.length - questions.length} of ${parsed.length} entries in ${file} failed validation and will be skipped.`,
    );
  }
  if (questions.length === 0) {
    console.error(`No valid questions found in ${file}. Aborting.`);
    process.exit(1);
  }

  let quiz = await getQuizBySlug(slug);
  if (quiz) {
    console.log(
      `Quiz already exists at slug "${slug}" (${quiz.$id}) — reusing it.`,
    );
  } else {
    quiz = await createQuiz({
      title,
      subject,
      slug,
      duration_minutes: Number(duration),
      is_published: false,
      is_paused: false,
      pass_threshold_pct: null,
    });
    console.log(`Created quiz "${title}" (${quiz.$id}) at slug "${slug}".`);
  }

  const existing = await getQuestionsForQuiz(quiz.$id);
  let nextOrder = existing.length + 1;

  let imported = 0;
  for (const q of questions) {
    await createQuestion({
      quiz_id: quiz.$id,
      question_text: q.question,
      option_a: q.options.A,
      option_b: q.options.B,
      option_c: q.options.C,
      option_d: q.options.D,
      option_e: q.options.E,
      correct_option: q.correct,
      explanation: q.explanation ?? "",
      order: nextOrder++,
    });
    imported += 1;
  }

  console.log(
    `Imported ${imported} questions into "${title}" (${quiz.$id}). ` +
      `It's created as a draft — publish it from /admin/quizzes/${quiz.$id} once you've spot-checked a few questions.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
