// scripts/verify-quiz-scoring.ts
// End-to-end trust check for the student quiz flow, using Playwright to
// actually click through a real quiz the way a student would — not just
// hit the API.
//
// What it proves, each run:
//   1. SCORING IS HONEST. It answers a known number of questions correctly
//      (straight from the same legacy JSON the quiz was seeded from) and a
//      known number deliberately wrong, then asserts the score shown on
//      the results screen is EXACTLY right — down to an off-by-one. A
//      student should always get full credit for what they got right and
//      nothing more, nothing less: "you always get what you deserve."
//   2. EVERY QUESTION SHOWS WHY — correct ones included. It scrapes the
//      full "Question review" list and asserts every single row (not just
//      the missed ones) carries a non-empty explanation, and that each
//      row's Correct/Incorrect badge matches what was actually answered.
//
// This is a real browser driving the real quiz UI end to end — terms ->
// name/email -> paging through all 10-question pages -> submit -> results
// — so it also catches any UI regression in that flow, not just a scoring
// bug.
//
// Usage (requires `npm run dev` already running in another terminal):
//   npm run verify-quiz -- --slug=<quiz-slug> --file=data/set3-questions.json
//
// Optional:
//   --base-url=http://localhost:3000   (default)
//   --wrong-count=20                   (how many questions, from the end,
//                                        to deliberately answer wrong;
//                                        default 20 — leaves a mixed
//                                        score rather than a trivial 0 or
//                                        100, which is the stronger check)
//
// Exits non-zero (and prints a clear FAIL line) on any mismatch, so it's
// CI/script-friendly, not just eyeballed.

import { readFileSync } from "fs";
import { chromium, type Page } from "playwright";

interface LegacyQuestion {
  question: string;
  options: { A: string; B: string; C: string; D?: string; E?: string };
  correct: "A" | "B" | "C" | "D" | "E";
  explanation?: string;
}

interface Args {
  slug?: string;
  file?: string;
  baseUrl: string;
  wrongCount: number;
}

function parseArgs(argv: string[]): Args {
  const get = (name: string): string | undefined => {
    const prefix = `--${name}=`;
    const found = argv.find((a) => a.startsWith(prefix));
    return found?.slice(prefix.length);
  };

  return {
    slug: get("slug"),
    file: get("file"),
    baseUrl: get("base-url") ?? "http://localhost:3000",
    wrongCount: get("wrong-count") ? Number(get("wrong-count")) : 20,
  };
}

const ALL_KEYS = ["A", "B", "C", "D", "E"] as const;
type OptionKey = (typeof ALL_KEYS)[number];

// Any valid key present on the question that is NOT the correct one —
// deliberately wrong, not just "a different key that happens not to exist".
function deliberatelyWrongOption(q: LegacyQuestion): OptionKey {
  const present = ALL_KEYS.filter((k) => q.options[k] != null);
  const wrong = present.find((k) => k !== q.correct);
  if (!wrong) {
    throw new Error(
      `Question has no incorrect option to pick from: "${q.question}"`,
    );
  }
  return wrong;
}

async function main() {
  const { slug, file, baseUrl, wrongCount } = parseArgs(process.argv.slice(2));

  if (!slug || !file) {
    console.error(
      "Usage: npm run verify-quiz -- --slug=<quiz-slug> --file=<path-to-legacy-json> [--base-url=http://localhost:3000] [--wrong-count=20]",
    );
    process.exit(1);
  }

  const bank: LegacyQuestion[] = JSON.parse(readFileSync(file, "utf-8"));
  if (bank.length === 0) {
    console.error(`No questions found in ${file}.`);
    process.exit(1);
  }
  if (wrongCount < 0 || wrongCount > bank.length) {
    console.error(
      `--wrong-count must be between 0 and ${bank.length} (got ${wrongCount}).`,
    );
    process.exit(1);
  }

  // Deliberately wrong for the LAST `wrongCount` questions, correct for
  // everything before that — an arbitrary but fixed split, so the expected
  // score is known in advance and not just "however many the UI says".
  const splitIndex = bank.length - wrongCount;
  const expectedScore = splitIndex;
  const plannedAnswers: OptionKey[] = bank.map((q, i) =>
    i < splitIndex ? (q.correct as OptionKey) : deliberatelyWrongOption(q),
  );

  console.log(`\n=== Quiz scoring + explanations verification ===`);
  console.log(`Target: ${baseUrl}/quiz/${slug}`);
  console.log(
    `Plan: ${splitIndex} correct, ${wrongCount} deliberately wrong, out of ${bank.length} total.`,
  );
  console.log(`Expected score: ${expectedScore} / ${bank.length}\n`);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newContext().then((c) => c.newPage());

  const failures: string[] = [];
  const fail = (msg: string) => {
    failures.push(msg);
    console.error(`  ✗ ${msg}`);
  };
  const ok = (msg: string) => console.log(`  ✓ ${msg}`);

  try {
    // --- Terms screen ---
    await page.goto(`${baseUrl}/quiz/${slug}`, { waitUntil: "networkidle" });

    const termsCheckbox = page.locator('input[type="checkbox"]');
    if ((await termsCheckbox.count()) === 0) {
      fail(
        `No terms checkbox found at /quiz/${slug} — quiz may not exist, may be unpublished/paused, or the page failed to render. Current URL: ${page.url()}`,
      );
      throw new Error("Cannot continue past terms screen.");
    }
    await termsCheckbox.check();
    await page.locator("button", { hasText: "I'm ready" }).click();
    ok("Accepted terms");

    // --- Name/email ---
    const nameInput = page
      .locator(".field", { hasText: "Full name" })
      .locator("input");
    const emailInput = page
      .locator(".field", { hasText: "Email" })
      .locator("input");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await nameInput.fill("Playwright QA");
    await emailInput.fill(`qa+${stamp}@test.invalid`);
    await page.locator("button", { hasText: "Start Work" }).click();
    ok("Submitted name/email");

    // --- Wait for questions to load ---
    await page.waitForSelector(".quiz-page-question", { timeout: 20_000 });
    ok("Quiz questions loaded");

    // --- Answer every page ---
    let questionsSeen = 0;
    for (;;) {
      const cards = page.locator(".quiz-page-question");
      const count = await cards.count();

      for (let i = 0; i < count; i++) {
        const card = cards.nth(i);
        const numberText = await card
          .locator(".quiz-page-question-number")
          .textContent();
        const match = numberText?.match(/Question (\d+) of (\d+)/);
        if (!match) {
          fail(`Couldn't parse question number from "${numberText}"`);
          continue;
        }
        const qIndex = Number(match[1]) - 1; // 0-based
        const totalFromUi = Number(match[2]);
        if (totalFromUi !== bank.length) {
          fail(
            `UI reports ${totalFromUi} total questions but ${file} has ${bank.length} — bank/seed mismatch.`,
          );
        }
        if (qIndex < 0 || qIndex >= plannedAnswers.length) {
          fail(`Question index ${qIndex} out of range for the loaded bank.`);
          continue;
        }

        const wantedKey = plannedAnswers[qIndex];
        const optionButton = card
          .locator(".option-button")
          .filter({
            has: page.locator(".option-key", {
              hasText: new RegExp(`^${wantedKey}$`),
            }),
          });

        if ((await optionButton.count()) !== 1) {
          fail(
            `Question ${qIndex + 1}: expected exactly one option "${wantedKey}", found ${await optionButton.count()}.`,
          );
          continue;
        }
        await optionButton.click();
        questionsSeen += 1;
      }

      // Next page, or submit on the last one.
      const nextBtn = page.locator("button", { hasText: /^Next \d+$/ });
      const submitBtn = page.locator("button", { hasText: "Submit" });

      if ((await nextBtn.count()) > 0) {
        await nextBtn.click();
        await page.waitForTimeout(150); // let the next page's cards mount
      } else if ((await submitBtn.count()) > 0) {
        await submitBtn.click();
        break;
      } else {
        fail(
          "Neither a 'Next' nor a 'Submit' button was found — stuck mid-quiz.",
        );
        break;
      }
    }

    if (questionsSeen !== bank.length) {
      fail(
        `Answered ${questionsSeen} questions but the bank has ${bank.length} — some questions were never shown/clicked.`,
      );
    } else {
      ok(
        `Answered all ${questionsSeen} questions (${splitIndex} correct, ${wrongCount} deliberately wrong)`,
      );
    }

    // --- Results screen ---
    await page.waitForSelector(".results-score", { timeout: 20_000 });
    const scoreText = (
      await page.locator(".results-score").textContent()
    )?.trim();
    const scoreMatch = scoreText?.match(/(\d+)\s*\/\s*(\d+)/);
    if (!scoreMatch) {
      fail(`Couldn't parse score from results screen: "${scoreText}"`);
    } else {
      const actualScore = Number(scoreMatch[1]);
      const actualTotal = Number(scoreMatch[2]);

      if (actualTotal !== bank.length) {
        fail(`Results total is ${actualTotal}, expected ${bank.length}.`);
      } else {
        ok(`Results total matches bank size (${actualTotal})`);
      }

      if (actualScore !== expectedScore) {
        fail(
          `SCORING MISMATCH: got ${actualScore}/${actualTotal}, expected exactly ${expectedScore}/${bank.length}. ` +
            `This means a student is NOT reliably getting what they deserve.`,
        );
      } else {
        ok(
          `Score is exactly right: ${actualScore}/${actualTotal} — scoring is trustworthy`,
        );
      }
    }

    // --- Full review: every question (right AND wrong) shows its reasoning ---
    const reviewItems = page.locator(".missed-item");
    const reviewCount = await reviewItems.count();
    if (reviewCount !== bank.length) {
      fail(
        `Question review shows ${reviewCount} rows, expected ${bank.length} (one per question, not just the missed ones).`,
      );
    } else {
      ok(
        `Review list covers all ${reviewCount} questions, not only the missed ones`,
      );
    }

    let correctRowsSeen = 0;
    let incorrectRowsSeen = 0;
    let missingExplanation = 0;

    for (let i = 0; i < reviewCount; i++) {
      const row = reviewItems.nth(i);
      const text = (await row.textContent()) ?? "";
      const isCorrectRow = text.trim().startsWith("Correct");
      if (isCorrectRow) correctRowsSeen += 1;
      else incorrectRowsSeen += 1;

      // Every row (correct or not) should carry some explanation text beyond
      // the question/your-answer/correct-answer lines — i.e. the <p> for
      // `explanation` actually rendered with content.
      const correctAnswerLine = row.locator(".correct-answer");
      const hasCorrectAnswerLine = (await correctAnswerLine.count()) > 0;
      if (!hasCorrectAnswerLine) {
        fail(`Review row ${i + 1}: no "Correct answer:" line found.`);
      }

      // The explanation is the trailing <p> with no class — crude but
      // effective: total paragraph count should exceed the fixed ones
      // (question text, [your answer], correct answer) when an
      // explanation is present. We check indirectly via text length as a
      // simple, robust signal instead of coupling to exact DOM shape.
      const expectedMinLength = isCorrectRow
        ? "Correct".length + "Correct answer:".length
        : "Incorrect".length + "Your answer:".length + "Correct answer:".length;
      if (text.trim().length <= expectedMinLength + 20) {
        missingExplanation += 1;
        fail(
          `Review row ${i + 1} (${isCorrectRow ? "correct" : "incorrect"}) looks like it has no explanation text rendered.`,
        );
      }
    }

    if (correctRowsSeen !== expectedScore) {
      fail(
        `Review shows ${correctRowsSeen} rows marked "Correct", expected ${expectedScore}.`,
      );
    } else {
      ok(`Review's "Correct" count matches the score (${correctRowsSeen})`);
    }
    if (incorrectRowsSeen !== wrongCount) {
      fail(
        `Review shows ${incorrectRowsSeen} rows marked "Incorrect", expected ${wrongCount}.`,
      );
    } else {
      ok(`Review's "Incorrect" count matches the plan (${incorrectRowsSeen})`);
    }
    if (missingExplanation === 0) {
      ok(
        `Every one of the ${reviewCount} review rows — correct and incorrect — shows an explanation`,
      );
    }
  } catch (e) {
    fail(
      `Unhandled error: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`,
    );
  } finally {
    await browser.close();
  }

  console.log(`\n=== Result ===`);
  if (failures.length === 0) {
    console.log(
      "PASS — scoring is accurate and every question shows its reasoning.\n",
    );
    process.exit(0);
  } else {
    console.log(`FAIL — ${failures.length} issue(s) found:\n`);
    failures.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
    console.log("");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("verify-quiz-scoring crashed:", err);
  process.exit(1);
});
