// Exhaustive end-to-end smoke test for the admin area.
//
// Captures EVERYTHING a browser can tell you, for EVERY page it visits:
//   - every console message (log/info/warn/error/debug), with source location
//   - every uncaught page error (JS exceptions that never reach console)
//   - every network request + response (method, URL, status, timing, size)
//   - every failed/aborted request, with the browser's own error text
//   - every cookie the browser holds, after every navigation
//   - a snapshot of what actually rendered (title, h1, body length, key
//     markers like tables/empty-states/error boundaries)
//
// It then walks through: /admin/login -> submit login -> /admin ->
// /admin/quizzes -> (first quiz's detail page, if any exist) -> logout.
// Each step is clearly labeled so a failure at any point is unambiguous
// about exactly which page and which layer (network vs console vs render)
// broke.
//
// Usage:
//   npm run smoke-test -- --email=you@example.com --password=yourpassword
//
// Requires `npm run dev` already running in a separate terminal.
import { chromium, type Page, type ConsoleMessage } from "playwright";

function parseArgs(): { email: string; password: string; baseUrl: string } {
  const args = process.argv.slice(2);
  const get = (name: string): string | undefined => {
    const prefix = `--${name}=`;
    const found = args.find((a) => a.startsWith(prefix));
    return found?.slice(prefix.length);
  };

  const email = get("email");
  const password = get("password");
  if (!email || !password) {
    console.error(
      "Usage: npm run smoke-test -- --email=you@example.com --password=yourpassword",
    );
    process.exit(1);
  }

  return {
    email,
    password,
    baseUrl: get("base-url") ?? "http://localhost:3000",
  };
}

type LogEntry = {
  step: string;
  kind: string;
  detail: string;
};

const log: LogEntry[] = [];

function record(step: string, kind: string, detail: string) {
  log.push({ step, kind, detail });
  // Print immediately too, so a crash mid-run still leaves a trail.
  console.log(`[${step}] [${kind}] ${detail}`);
}

function attachLoggers(page: Page, stepRef: { current: string }) {
  page.on("console", (msg: ConsoleMessage) => {
    const loc = msg.location();
    record(
      stepRef.current,
      `console.${msg.type()}`,
      `${msg.text()}${loc.url ? `  (${loc.url}:${loc.lineNumber})` : ""}`,
    );
  });

  page.on("pageerror", (err) => {
    record(
      stepRef.current,
      "pageerror (uncaught exception)",
      err.stack ?? String(err),
    );
  });

  page.on("request", (request) => {
    record(stepRef.current, "request", `${request.method()} ${request.url()}`);
  });

  page.on("requestfailed", (request) => {
    record(
      stepRef.current,
      "request FAILED",
      `${request.method()} ${request.url()} — ${request.failure()?.errorText ?? "unknown error"}`,
    );
  });

  page.on("response", async (response) => {
    const status = response.status();
    const kind = status >= 400 ? "response ERROR" : "response";
    record(
      stepRef.current,
      kind,
      `${status} ${response.request().method()} ${response.url()}`,
    );
  });

  page.on("crash", () => {
    record(stepRef.current, "CRASH", "page crashed");
  });

  page.on("dialog", async (dialog) => {
    record(stepRef.current, "dialog", `${dialog.type()}: ${dialog.message()}`);
    await dialog.dismiss().catch(() => {});
  });
}

async function snapshotPage(page: Page, stepRef: { current: string }) {
  const url = page.url();
  const title = await page.title().catch(() => "(error reading title)");
  const h1 = await page.textContent("h1").catch(() => null);
  const bodyText = await page.textContent("body").catch(() => "");
  const tableCount = await page
    .locator("table")
    .count()
    .catch(() => -1);
  const formCount = await page
    .locator("form")
    .count()
    .catch(() => -1);
  const cookies = await page.context().cookies();

  record(stepRef.current, "snapshot: URL", url);
  record(stepRef.current, "snapshot: title", title);
  record(stepRef.current, "snapshot: h1", h1 ?? "(none)");
  record(
    stepRef.current,
    "snapshot: body length",
    `${bodyText?.length ?? 0} characters`,
  );
  record(stepRef.current, "snapshot: <table> count", String(tableCount));
  record(stepRef.current, "snapshot: <form> count", String(formCount));
  record(
    stepRef.current,
    "snapshot: cookies",
    cookies.length === 0
      ? "NONE"
      : cookies
          .map(
            (c) =>
              `${c.name}(domain=${c.domain},httpOnly=${c.httpOnly},secure=${c.secure},sameSite=${c.sameSite})`,
          )
          .join(", "),
  );
}

async function main() {
  const { email, password, baseUrl } = parseArgs();
  const stepRef = { current: "init" };

  console.log(`\n=== Quizzap exhaustive smoke test ===`);
  console.log(`Target: ${baseUrl}\n`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  attachLoggers(page, stepRef);

  // --- Step 1: login page ---
  stepRef.current = "1-login-page-load";
  await page
    .goto(`${baseUrl}/admin/login`, { waitUntil: "networkidle" })
    .catch((e) => {
      record(stepRef.current, "goto FAILED", String(e));
    });
  await snapshotPage(page, stepRef);

  // --- Step 2: submit login ---
  stepRef.current = "2-login-submit";
  const emailInput = page.locator('input[type="email"]');
  const passwordInput = page.locator('input[type="password"]');
  const submitBtn = page.locator('button[type="submit"]');

  if ((await emailInput.count()) === 0) {
    record(
      stepRef.current,
      "FATAL",
      "no <input type=email> found on login page — cannot continue",
    );
  } else {
    await emailInput.fill(email);
    await passwordInput.fill(password);

    try {
      const [loginResponse] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/admin/login") &&
            res.request().method() === "POST",
          { timeout: 10_000 },
        ),
        submitBtn.click(),
      ]);
      const status = loginResponse.status();
      const body = await loginResponse.json().catch(() => "(not JSON)");
      record(stepRef.current, "login POST status", String(status));
      record(stepRef.current, "login POST body", JSON.stringify(body));
    } catch (e) {
      record(stepRef.current, "login POST never observed", String(e));
    }

    await page.waitForTimeout(2000);
    await snapshotPage(page, stepRef);
  }

  // --- Step 3: direct nav to /admin ---
  stepRef.current = "3-nav-admin-dashboard";
  await page
    .goto(`${baseUrl}/admin`, { waitUntil: "networkidle" })
    .catch((e) => {
      record(stepRef.current, "goto FAILED", String(e));
    });
  await snapshotPage(page, stepRef);

  const bodyAfterAdmin = await page.textContent("body").catch(() => "");
  if (page.url().includes("/admin/login")) {
    record(
      stepRef.current,
      "VERDICT",
      "BOUNCED BACK TO LOGIN — session not recognized",
    );
  } else if ((bodyAfterAdmin ?? "").includes("No quizzes yet")) {
    record(stepRef.current, "VERDICT", "Dashboard rendered, shows empty state");
  } else {
    const tableCount = await page
      .locator("table")
      .count()
      .catch(() => -1);
    record(
      stepRef.current,
      "VERDICT",
      tableCount > 0
        ? "Dashboard rendered with a table — looks correct"
        : "Dashboard URL reached but no table and no empty-state text — possible render error",
    );
  }

  // --- Step 4: /admin/quizzes ---
  stepRef.current = "4-nav-quizzes-list";
  await page
    .goto(`${baseUrl}/admin/quizzes`, { waitUntil: "networkidle" })
    .catch((e) => {
      record(stepRef.current, "goto FAILED", String(e));
    });
  await snapshotPage(page, stepRef);

  // --- Step 5: first quiz detail page, if any row links exist ---
  stepRef.current = "5-nav-first-quiz-detail";
  const quizLink = page.locator('a[href^="/admin/quizzes/"]').first();
  const quizLinkCount = await quizLink.count().catch(() => 0);
  if (quizLinkCount > 0) {
    const href = await quizLink.getAttribute("href");
    record(stepRef.current, "found quiz link", href ?? "(no href)");
    await page
      .goto(`${baseUrl}${href}`, { waitUntil: "networkidle" })
      .catch((e) => {
        record(stepRef.current, "goto FAILED", String(e));
      });
    await snapshotPage(page, stepRef);
  } else {
    record(
      stepRef.current,
      "skipped",
      "no quiz detail links found on /admin/quizzes",
    );
  }

  // --- Step 6: logout ---
  stepRef.current = "6-logout";
  const logoutBtn = page.locator("button", { hasText: "Log out" });
  const logoutCount = await logoutBtn.count().catch(() => 0);
  if (logoutCount > 0) {
    try {
      const [logoutResponse] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/admin/login") &&
            res.request().method() === "DELETE",
          { timeout: 10_000 },
        ),
        logoutBtn.click(),
      ]);
      record(
        stepRef.current,
        "logout DELETE status",
        String(logoutResponse.status()),
      );
    } catch (e) {
      record(stepRef.current, "logout DELETE never observed", String(e));
    }
    await page.waitForTimeout(1000);
    await snapshotPage(page, stepRef);
  } else {
    record(
      stepRef.current,
      "skipped",
      "no 'Log out' button found on this page",
    );
  }

  // --- Final summary ---
  console.log(`\n\n=== FULL LOG SUMMARY (${log.length} entries) ===`);
  const byKind = new Map<string, number>();
  for (const entry of log) {
    byKind.set(entry.kind, (byKind.get(entry.kind) ?? 0) + 1);
  }
  for (const [kind, count] of byKind.entries()) {
    console.log(`  ${kind}: ${count}`);
  }

  const errors = log.filter(
    (e) =>
      e.kind.includes("ERROR") ||
      e.kind.includes("FAILED") ||
      e.kind.includes("FATAL") ||
      e.kind.includes("pageerror") ||
      e.kind === "CRASH",
  );
  console.log(`\n=== ALL ERRORS/FAILURES (${errors.length}) ===`);
  errors.forEach((e, i) =>
    console.log(
      `  [${i + 1}] step=${e.step} kind=${e.kind}\n      ${e.detail}`,
    ),
  );

  const verdicts = log.filter((e) => e.kind === "VERDICT");
  console.log(`\n=== VERDICTS ===`);
  verdicts.forEach((v) => console.log(`  step=${v.step}: ${v.detail}`));

  console.log("\n=== Done ===\n");

  await browser.close();
}

main().catch((err) => {
  console.error("Smoke test crashed:", err);
  process.exit(1);
});
