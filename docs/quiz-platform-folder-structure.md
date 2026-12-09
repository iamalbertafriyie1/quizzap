# Quiz Platform — Folder Structure (Next.js App Router)

**Last updated:** 2026-12-08
**Framework:** Next.js (App Router), deployed on Vercel, backed by Appwrite

This lays out every folder and file in the repo, what it contains, and why it exists. Matches the data model in `quiz-platform-db-schema.md` and the flows in `quiz-platform-decisions.md`.

---

```
quizapp/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── globals.css
│   │
│   ├── quiz/
│   │   └── [slug]/
│   │       ├── page.tsx
│   │       └── components/
│   │           ├── TermsScreen.tsx
│   │           ├── NameEmailForm.tsx
│   │           ├── QuestionCard.tsx
│   │           ├── JumpGrid.tsx
│   │           ├── Timer.tsx
│   │           └── ResultsScreen.tsx
│   │
│   ├── admin/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── login/
│   │   │   └── page.tsx
│   │   ├── quizzes/
│   │   │   ├── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   └── [quizId]/
│   │   │       ├── page.tsx
│   │   │       ├── questions/
│   │   │       │   └── page.tsx
│   │   │       └── attempts/
│   │   │           └── page.tsx
│   │   └── components/
│   │       ├── AdminNav.tsx
│   │       ├── QuizTable.tsx
│   │       ├── AttemptsTable.tsx
│   │       ├── QuestionForm.tsx
│   │       └── ExportCsvButton.tsx
│   │
│   └── api/
│       ├── quiz/
│       │   └── [slug]/
│       │       └── questions/
│       │           └── route.ts
│       ├── submit-attempt/
│       │   └── route.ts
│       └── admin/
│           ├── quizzes/
│           │   └── route.ts
│           ├── questions/
│           │   └── route.ts
│           ├── attempts/
│           │   └── route.ts
│           └── import/
│               └── route.ts
│
├── lib/
│   ├── appwrite/
│   │   ├── client.ts
│   │   ├── server.ts
│   │   └── collections.ts
│   ├── scoring.ts
│   ├── validation.ts
│   └── auth.ts
│
├── types/
│   └── index.ts
│
├── scripts/
│   └── import-questions.ts
│
├── public/
│   └── favicon.ico
│
├── .env.local
├── .env.example
├── next.config.js
├── package.json
├── tsconfig.json
└── README.md
```

---

## `app/` — routes and pages

### `app/layout.tsx`
Root layout. Wraps every page with shared `<html>`/`<body>`, global CSS import, and any top-level providers (e.g. a theme provider for light/dark mode). Exists because Next.js App Router requires a root layout for every app.

### `app/page.tsx`
The home page — likely just a simple landing page or redirect, since students arrive via a direct quiz link (`/quiz/[slug]`) rather than browsing from the homepage. Could later list published quizzes if you want a public catalog.

### `app/globals.css`
Shared base styles (resets, CSS variables for colors/spacing) so every page and component pulls from one source instead of re-declaring design tokens.

---

### `app/quiz/[slug]/page.tsx`
The public, student-facing take-quiz page. `[slug]` is the dynamic route param matching `quizzes.slug` from the schema. Orchestrates the whole student flow: fetches quiz metadata (via `lib/appwrite/server.ts`, server-side), renders the terms screen, then the name/email form, then the timed question flow, then calls `/api/submit-attempt` and renders results. This is the single most important page in the app — it's what you actually share with students.

### `app/quiz/[slug]/components/TermsScreen.tsx`
Renders the instructions/terms text and the "I'm ready" checkbox, matching the T&Cs screen from the artifact version. Kept separate from the page file so the page stays readable as a flow coordinator, not a wall of JSX.

### `app/quiz/[slug]/components/NameEmailForm.tsx`
Captures `student_name` and `student_email` with client-side validation before unlocking "Start Work." Separated out because it's a self-contained, reusable form with its own validation state.

### `app/quiz/[slug]/components/QuestionCard.tsx`
Renders one question and its four options, handles answer selection. The single most-reused component in the student flow — one instance per question, swapped as the student navigates.

### `app/quiz/[slug]/components/JumpGrid.tsx`
The numbered grid letting a student jump to any question and see which ones are answered — ported directly from the artifact version's UX, since that worked well.

### `app/quiz/[slug]/components/Timer.tsx`
Renders and ticks down the countdown, and calls a provided `onTimeUp` callback that triggers auto-submission. Isolated so its interval logic doesn't entangle with the rest of the page's state.

### `app/quiz/[slug]/components/ResultsScreen.tsx`
Renders score, percentage, and the missed-question breakdown — using only the data returned from `/api/submit-attempt`, never anything computed client-side, per the trust model in the decisions doc.

---

### `app/admin/layout.tsx`
Wraps every `/admin/*` route with an auth check (redirects to `/admin/login` if no valid Appwrite session) and the shared admin navigation. Exists so you don't repeat the auth-gate logic on every admin page individually.

### `app/admin/page.tsx`
Admin dashboard home — likely an overview: list of quizzes with attempt counts and average scores at a glance.

### `app/admin/login/page.tsx`
Simple email/password login form against Appwrite Auth. The only `/admin` route that doesn't require a session, by definition.

### `app/admin/quizzes/page.tsx`
Full list of quizzes (published and draft), using `QuizTable.tsx`, with a link to create a new one.

### `app/admin/quizzes/new/page.tsx`
Form to create a new quiz (title, subject, slug, duration). Separate route rather than a modal, so it's directly linkable/bookmarkable.

### `app/admin/quizzes/[quizId]/page.tsx`
Single quiz's overview/edit screen — title, duration, publish toggle, and links into its questions and attempts sub-pages.

### `app/admin/quizzes/[quizId]/questions/page.tsx`
Manage the question bank for one quiz — list, add, edit, delete, reorder. This is the Phase 3 authoring UI from the decisions doc, replacing the need to hand-build a new HTML file per quiz.

### `app/admin/quizzes/[quizId]/attempts/page.tsx`
The actual "View submissions" replacement — a sortable/filterable table of every attempt for this quiz (name, email, score, %, timed-out, finished_at), with a CSV export button. This is the core deliverable you asked for ("I get a dashboard to view their scores").

### `app/admin/components/*`
- `AdminNav.tsx` — shared sidebar/topbar navigation across all admin pages.
- `QuizTable.tsx` — reusable table for listing quizzes.
- `AttemptsTable.tsx` — reusable table for listing attempts, used by the per-quiz attempts page.
- `QuestionForm.tsx` — add/edit form for a single question (text, four options, correct option, explanation).
- `ExportCsvButton.tsx` — triggers a client-side CSV download of whatever attempts are currently displayed/filtered.

Each is split into its own file because the admin pages above compose them rather than re-implementing table/form logic per page.

---

## `app/api/` — server-side routes (the trust boundary)

### `app/api/quiz/[slug]/questions/route.ts`
**GET** — Server-side only. Fetches questions for a quiz from Appwrite using the server API key, strips `correct_option` and `explanation`, and returns only what the student's browser is allowed to see. This is the route that closes the "view source to see answers" gap — the correct answers simply never travel to the client at this point.

### `app/api/submit-attempt/route.ts`
**POST** — The most security-critical file in the whole app. Receives the student's answers, re-fetches the real `correct_option` values server-side, computes `score`/`percentage`/`timed_out` independently of anything the client claims, writes the `attempts` document, and returns the score + missed-question breakdown. Implements the scoring logic documented in `quiz-platform-db-schema.md`.

### `app/api/admin/quizzes/route.ts`
**GET/POST** — List and create quizzes, used by the admin dashboard. Requires a valid admin session (checked via `lib/auth.ts`).

### `app/api/admin/questions/route.ts`
**GET/POST/PATCH/DELETE** — CRUD for questions within a quiz, backing the question-authoring admin page.

### `app/api/admin/attempts/route.ts`
**GET** — Fetches attempts for a given quiz (with filtering/sorting params), backing the attempts dashboard table and CSV export.

### `app/api/admin/import/route.ts`
**POST** — Accepts the existing parsed JSON question banks (Gerontology/Gynaecology format: `question`, `options.A–D`, `correct`, `explanation`) and bulk-creates `questions` documents for a given quiz. This is the programmatic counterpart to `scripts/import-questions.ts` — useful if you want to trigger an import from the admin UI rather than running a script locally.

---

## `lib/` — shared logic, no UI

### `lib/appwrite/client.ts`
Initializes the Appwrite **client-side** SDK instance (public endpoint/project ID only — no API key). Used only where the browser needs to talk to Appwrite directly, which should be rare to none in this design, since most access goes through API routes.

### `lib/appwrite/server.ts`
Initializes the Appwrite **server-side** SDK instance using the private API key (read from `process.env`, never exposed to the client). Every API route in `app/api/` imports from here, not from `client.ts`. This separation is the backbone of the trust model — mixing these up is the single easiest way to accidentally leak the API key to the browser.

### `lib/appwrite/collections.ts`
Typed helper functions wrapping common Appwrite calls — e.g. `getQuizBySlug()`, `getQuestionsForQuiz()`, `createAttempt()`. Centralizes collection IDs and query patterns so they're written once and reused across API routes, instead of each route hand-rolling its own Appwrite query syntax.

### `lib/scoring.ts`
Pure function(s) that take a quiz's questions + a student's answers and return `{ score, total, percentage, missed, timed_out }`. Kept separate from the API route itself so the scoring logic can be unit-tested in isolation, without needing to mock an HTTP request.

### `lib/validation.ts`
Shared validation helpers (email format, name non-empty, answers array shape) used both client-side (for instant form feedback) and server-side (never trust the client validation alone) — one implementation, two call sites.

### `lib/auth.ts`
Helpers for checking whether the current request/session belongs to an `admin`-labelled Appwrite user. Used by `app/admin/layout.tsx` and every `app/api/admin/*` route, so the admin-gating logic exists in exactly one place.

---

## `types/index.ts`
Shared TypeScript types/interfaces mirroring the schema: `Quiz`, `Question`, `QuestionPublic` (the stripped version sent to students), `Attempt`, `ScoringResult`. Keeping these in one file means the frontend, API routes, and scripts all agree on shape, and a schema change surfaces as type errors everywhere it matters instead of silent runtime bugs.

---

## `scripts/import-questions.ts`
A standalone Node script (run with `ts-node` or similar, not part of the deployed app) that reads the existing Gerontology/Gynaecology JSON files and bulk-creates `questions` documents via the Appwrite server SDK. Exists so you don't have to re-parse the docx files again — it reuses the already-validated JSON output from the artifact-building work.

---

## Root files

### `.env.local` / `.env.example`
`.env.local` holds real secrets (`APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_API_KEY`) and is gitignored. `.env.example` is committed, listing the variable names with blank/placeholder values, so anyone (including future-you on a new machine) knows what to set without guessing.

### `next.config.js`
Next.js configuration — likely minimal for this project (maybe image domains if you add quiz thumbnails later).

### `package.json`
Dependencies (`next`, `appwrite` / `node-appwrite`, `react`, etc.) and scripts (`dev`, `build`, `start`, plus a `import-questions` script entry for convenience).

### `tsconfig.json`
TypeScript configuration — path aliases (e.g. `@/lib/*`, `@/types/*`) so imports stay short and move-proof as the project grows.

### `README.md`
Setup instructions: environment variables needed, how to run locally, how to run the import script, and a link back to the three planning docs (`quiz-platform-decisions.md`, `quiz-platform-db-schema.md`, this file) so the "why" behind the structure isn't lost once the repo has a life of its own.
