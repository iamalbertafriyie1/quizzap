// scripts/verify-quiz-scroll.ts
// Checks the scroll-position fix in QuizFlow.tsx: clicking "Next" should
// land the viewport on the new page's FIRST question, and clicking a
// JumpGrid button should land on that EXACT question — not wherever the
// scroll happened to be left from the previous page.
//
// This is a UI/UX check, not a scoring check (see verify-quiz-scoring.ts
// for that). It answers nothing and submits nothing; it just drives the
// terms/name-email screens, then inspects scroll position after each
// navigation action.
//
// Usage (requires `npm run dev` already running in another terminal, or
// pass --base-url for a deployed site):
//   npm run verify-quiz-scroll -- --slug=<quiz-slug>
//
// Optional:
//   --base-url=http://localhost:3000   (default)

import { chromium, type Page } from "playwright";

interface Args {
  slug?: string;
  baseUrl: string;
}

function parseArgs(argv: string[]): Args {
  const get = (name: string): string | undefined => {
    const prefix = `--${name}=`;
    const found = argv.find((a) => a.startsWith(prefix));
    return found?.slice(prefix.length);
  };
  return {
    slug: get("slug"),
    baseUrl: get("base-url") ?? "http://localhost:3000",
  };
}

// A question card counts as "in view at the top" if its top edge is within
// this many pixels of the viewport's top edge. Some slack for sticky
// headers/watermarks rather than requiring a pixel-perfect 0.
const TOP_TOLERANCE_PX = 120;

async function getCardTopOffset(
  page: Page,
  questionIndex: number,
): Promise<number | null> {
  const card = page.locator(`#question-${questionIndex}`);
  if ((await card.count()) === 0) return null;
  const box = await card.boundingBox();
  return box ? box.y : null;
}

async function main() {
  const { slug, baseUrl } = parseArgs(process.argv.slice(2));
  if (!slug) {
    console.error(
      "Usage: npm run verify-quiz-scroll -- --slug=<quiz-slug> [--base-url=http://localhost:3000]",
    );
    process.exit(1);
  }

  console.log(`\n=== Quiz scroll-position verification ===`);
  console.log(`Target: ${baseUrl}/quiz/${slug}`);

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
        `No terms checkbox found at /quiz/${slug} — quiz may not exist, be unpublished/paused, or failed to render.`,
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
    await nameInput.fill("Playwright Scroll QA");
    await emailInput.fill(`scrollqa+${stamp}@test.invalid`);
    await page.locator("button", { hasText: "Start Work" }).click();
    ok("Submitted name/email");

    await page.waitForSelector(".quiz-page-question", { timeout: 20_000 });
    ok("Quiz questions loaded");

    // --- Check 1: Next lands on this page's FIRST question ---
    // Scroll to the bottom of the current (first) page before clicking
    // Next, so if the old bug were present, the stale scroll position
    // would visibly leave us near the bottom of the new page too.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(100);

    const nextBtn = page.locator("button", { hasText: /^Next \d+$/ });
    if ((await nextBtn.count()) === 0) {
      fail(
        "No 'Next' button found on the first page — can't test pagination scroll (quiz may have only one page).",
      );
    } else {
      await nextBtn.click();
      await page.waitForTimeout(250); // let the new page mount + scroll effect run

      // Page 2's first question is global index 10 (0-based) for PAGE_SIZE=10.
      const firstQOnPage2 = 10;
      const topOffset = await getCardTopOffset(page, firstQOnPage2);
      if (topOffset === null) {
        fail(
          `Could not find question card #question-${firstQOnPage2} after clicking Next — did the page/index math change?`,
        );
      } else if (Math.abs(topOffset) > TOP_TOLERANCE_PX) {
        fail(
          `After clicking Next, question ${firstQOnPage2 + 1}'s card is ${Math.round(topOffset)}px from the viewport top (expected within ${TOP_TOLERANCE_PX}px). The page likely kept the old scroll position instead of scrolling to the first question.`,
        );
      } else {
        ok(
          `Next correctly scrolled to question ${firstQOnPage2 + 1} (top offset ${Math.round(topOffset)}px)`,
        );
      }
    }

    // --- Check 2: JumpGrid lands on the EXACT clicked question ---
    // Jump to a question on a different page than where we currently are,
    // and somewhere other than that page's first question, so a "just
    // lands on the page" bug (landing on question 21 instead of 25, say)
    // would be caught, not masked by picking a page-start index again.
    const targetIndex = 24; // question 25, third page (indexes 20-29) for PAGE_SIZE=10
    const jumpButton = page.locator(".jump-grid button", {
      hasText: new RegExp(`^${targetIndex + 1}$`),
    });
    if ((await jumpButton.count()) === 0) {
      fail(
        `JumpGrid button for question ${targetIndex + 1} not found — bank may have fewer than ${targetIndex + 1} questions.`,
      );
    } else {
      // Scroll away first so a false pass (accidentally already at the top)
      // can't hide a real bug.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(100);

      await jumpButton.click();
      await page.waitForTimeout(250);

      const topOffset = await getCardTopOffset(page, targetIndex);
      if (topOffset === null) {
        fail(
          `Could not find question card #question-${targetIndex} after JumpGrid click.`,
        );
      } else if (Math.abs(topOffset) > TOP_TOLERANCE_PX) {
        fail(
          `After clicking JumpGrid button ${targetIndex + 1}, that question's card is ${Math.round(topOffset)}px from the viewport top (expected within ${TOP_TOLERANCE_PX}px). JumpGrid likely only changed the page, not the scroll position.`,
        );
      } else {
        ok(
          `JumpGrid correctly scrolled to question ${targetIndex + 1} (top offset ${Math.round(topOffset)}px)`,
        );
      }
    }

    // --- Check 3: Previous also lands on the first question of its page ---
    const prevBtn = page.locator("button", { hasText: /^Previous \d+$/ });
    if ((await prevBtn.count()) > 0) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(100);
      await prevBtn.click();
      await page.waitForTimeout(250);

      // targetIndex=24 is on page 2 (0-based), i.e. questions 20-29, so
      // Previous from there goes to page 1, first question = index 10.
      const expectedIndex = 10;
      const topOffset = await getCardTopOffset(page, expectedIndex);
      if (topOffset === null) {
        fail(
          `Could not find question card #question-${expectedIndex} after clicking Previous.`,
        );
      } else if (Math.abs(topOffset) > TOP_TOLERANCE_PX) {
        fail(
          `After clicking Previous, question ${expectedIndex + 1}'s card is ${Math.round(topOffset)}px from the viewport top (expected within ${TOP_TOLERANCE_PX}px).`,
        );
      } else {
        ok(
          `Previous correctly scrolled to question ${expectedIndex + 1} (top offset ${Math.round(topOffset)}px)`,
        );
      }
    } else {
      console.log(
        "  (No 'Previous' button available to test — may already be on page 1.)",
      );
    }
  } catch (err) {
    if (failures.length === 0) {
      fail(
        `Unhandled error: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  } finally {
    await browser.close();
  }

  console.log(`\n=== Result ===`);
  if (failures.length === 0) {
    console.log(
      "PASS — Next/Previous/JumpGrid all scroll to the correct question.",
    );
  } else {
    console.log(`FAIL — ${failures.length} issue(s) found:\n`);
    failures.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
