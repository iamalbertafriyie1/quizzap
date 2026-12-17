// End-to-end check for the "Save results for later" export feature.
//
// Walks a real quiz attempt in a real browser (terms -> name/email ->
// answer every question -> submit -> results), clicks the new export
// button, captures the triggered browser download, and asserts the
// downloaded file is a well-formed, self-contained HTML snapshot
// containing the score and the full per-question review (correct and
// incorrect alike).
//
// Requires `npm run dev` already running in a separate terminal, and a
// published, non-paused quiz to test against (seed one with
// `npm run seed-quiz` if you don't have one).
//
// Usage:
//   npx ts-node -r dotenv/config scripts/test-export-results.ts --slug=your-quiz-slug
//   # optional flags:
//   --base-url=http://localhost:3000   (default)
//   --name="Jane Student"              (default: "Export Test Student")
//   --email=jane@example.com           (default: "export-test@example.com")
//   --headed                           (default: headless)

import { chromium, type Page } from "playwright";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (name: string): string | undefined => {
    const prefix = `--${name}=`;
    const found = args.find((a) => a.startsWith(prefix));
    return found?.slice(prefix.length);
  };

  const slug = get("slug");
  if (!slug) {
    console.error(
      "Usage: npx ts-node -r dotenv/config scripts/test-export-results.ts --slug=your-quiz-slug",
    );
    process.exit(1);
  }

  return {
    slug,
    baseUrl: get("base-url") ?? "http://localhost:3000",
    name: get("name") ?? "Export Test Student",
    email: get("email") ?? "export-test@example.com",
    headed: args.includes("--headed"),
  };
}

function ok(label: string, cond: boolean, detail?: string) {
  if (cond) {
    console.log(`  \u2713 ${label}`);
  } else {
    console.error(`  \u2717 ${label}${detail ? ` — ${detail}` : ""}`);
    process.exitCode = 1;
  }
}

async function answerAllVisibleQuestions(page: Page) {
  const cards = page.locator(".question-card");
  const count = await cards.count();
  for (let i = 0; i < count; i++) {
    // Pick the first option on each visible question — content doesn't
    // matter for this test, only that every question ends up answered so
    // the "Submit" button appears and we get a predictable results page.
    await cards.nth(i).locator(".option-button").first().click();
  }
}

async function run() {
  const { slug, baseUrl, name, email, headed } = parseArgs();

  const browser = await chromium.launch({ headless: !headed });
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();

  page.on("pageerror", (err) =>
    console.error(`  [pageerror] ${err.stack ?? err}`),
  );
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      console.error(`  [console.error] ${msg.text()}`);
    }
  });

  try {
    console.log(`Step 1: open /quiz/${slug}`);
    await page.goto(`${baseUrl}/quiz/${slug}`, { waitUntil: "networkidle" });

    console.log("Step 2: accept terms");
    const quizTitle = (await page.locator("h2").first().textContent())?.trim();
    await page.locator(".terms-ack input[type=checkbox]").check();
    await page.getByRole("button", { name: "I'm ready" }).click();

    console.log("Step 3: enter name/email and start");
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Start Work" }).click();

    console.log("Step 4: answer every question across all pages");
    await page.waitForSelector(".question-card", { timeout: 15000 });
    // Keep answering the current page and advancing until the Submit
    // button (last page) is present instead of a Next button.
    for (let guard = 0; guard < 50; guard++) {
      await answerAllVisibleQuestions(page);
      const submitBtn = page.getByRole("button", { name: "Submit" });
      if (await submitBtn.isVisible()) {
        await submitBtn.click();
        break;
      }
      await page.getByRole("button", { name: /^Next/ }).click();
      await page.waitForTimeout(100);
    }

    console.log("Step 5: wait for results screen");
    await page.waitForSelector(".results-score", { timeout: 15000 });
    const scoreText = (
      await page.locator(".results-score").first().textContent()
    )?.trim();
    ok(
      "results screen shows a score",
      !!scoreText && /\d+\s*\/\s*\d+/.test(scoreText),
      scoreText ?? "(empty)",
    );

    console.log('Step 6: click "Save results for later" and capture download');
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 10000 }),
      page
        .getByRole("button", { name: "Save results for later" })
        .first()
        .click(),
    ]);

    const suggested = download.suggestedFilename();
    ok(
      "downloaded filename matches <slug>-results-<date>.html",
      new RegExp(`^${slug}-results-\\d{4}-\\d{2}-\\d{2}\\.html$`).test(
        suggested,
      ),
      suggested,
    );

    const savePath = path.join(
      fs.mkdtempSync(path.join(os.tmpdir(), "quizzap-export-")),
      suggested,
    );
    await download.saveAs(savePath);
    const html = fs.readFileSync(savePath, "utf8");

    ok("saved file is non-empty", html.length > 0);
    ok(
      "is a standalone HTML document",
      html.trim().startsWith("<!doctype html>"),
    );
    ok(
      "has no external script/stylesheet references",
      !/<script\s+src=|<link\s+rel="stylesheet"\s+href="https?:/i.test(html),
    );
    ok(
      "contains the quiz title",
      !!quizTitle && html.includes(quizTitle),
      quizTitle ?? "(not found on downloaded file render)",
    );
    ok(
      "contains the score shown on screen",
      !!scoreText && html.includes(scoreText.replace(/\s+/g, " ")),
    );
    ok(
      "contains a 'Question review' section",
      html.includes("Question review"),
    );
    ok(
      "review includes at least one Correct and/or Incorrect badge",
      /Correct|Incorrect/.test(html),
    );
    ok(
      "contains the offline-friendly footer note",
      html.includes("works offline"),
    );

    console.log(`\nSaved export inspected at: ${savePath}`);
  } finally {
    await browser.close();
  }

  if (process.exitCode === 1) {
    console.error("\nFAILED — see \u2717 lines above.");
  } else {
    console.log("\nAll checks passed.");
  }
}

run();
