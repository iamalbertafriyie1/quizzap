# Quiz Platform — Architecture & Decisions

**Project working name:** QuizApp (placeholder — rename when registering the repo)
**Owner:** Albert
**Status:** Planning / Phase 0
**Last updated:** 2026-12-08

---

## 1. Problem Statement

The current quiz/exam system is built as standalone, self-contained HTML artifacts published through Claude. This worked for a first pass but has hard limitations:

- Sharing requires every taker to have a Claude account and be signed in for automatic score capture to work.
- Claude's artifact sharing settings are plan-restricted — links can't reliably be shared outside the owner's account on the current plan.
- Correct answers live in the client-side JavaScript, so anyone who inspects page source can see every answer before attempting the quiz.
- No durable, queryable dashboard — results live inside the artifact's own storage layer, not in infrastructure Albert owns or controls.
- No authoring workflow — each new quiz requires regenerating a full HTML file from scratch.

**Goal:** Build a Next.js web app, deployed on Vercel, backed by Appwrite, that lets students take a quiz and see their score immediately, while Albert gets a real dashboard of every attempt — without depending on Claude's artifact runtime at all.

---

## 2. Stack Decisions

| Concern | Decision | Rationale |
|---|---|---|
| Frontend framework | **Next.js (App Router)** | Already Albert's primary stack (MediCPD's `medicpd-platform`); native Vercel deployment with zero config |
| Hosting | **Vercel** | Free tier covers this scale; git-push-to-deploy matches Albert's existing workflow |
| Backend/data | **Appwrite** | Albert already runs Appwrite in production for MediCPD (`medicpd_main`); reuses known patterns (collections, auth, Cloud Functions) instead of introducing a new backend paradigm |
| Auth (students) | **Email + name capture only, no account required** | Lowers friction for one-off quiz takers; identity is self-reported, not authenticated — see §6 Trust Model |
| Auth (admin/Albert) | **Appwrite Auth (email/password)**, session-gated `/admin` routes | Mirrors the organizer-dashboard auth-gate pattern already used in MediCPD |
| Scoring | **Server-side only**, via Next.js API route or Appwrite Function | Correct answers never reach the client before submission — closes the "view source to see answers" gap in the artifact version |
| Question authoring | **Docx → JSON importer script (reused from this project's parsing work)**, later a simple admin form | Avoids hand-coding each quiz; leverages the pandoc/regex parsing pipeline already built and validated on the Gerontology/Gynaecology question banks |

---

## 3. Data Model (Appwrite Collections)

### `quizzes`
| Field | Type | Notes |
|---|---|---|
| `title` | string | e.g. "Gerontology & Home-Based Nursing" |
| `subject` | string | grouping/filter key |
| `duration_minutes` | integer | e.g. 90 |
| `is_published` | boolean | draft vs. live |
| `is_paused` | boolean | reversible stop on a live quiz; always visible, never attemptable while paused |
| `created_at` | datetime | |

### `questions`
| Field | Type | Notes |
|---|---|---|
| `quiz_id` | relationship → quizzes | |
| `question_text` | string | |
| `options` | array of strings | typically 4 (A–D) |
| `correct_index` | integer | **never sent to client pre-submission** |
| `explanation` | string | shown only after scoring |
| `order` | integer | display order, if not randomized |

### `attempts`
| Field | Type | Notes |
|---|---|---|
| `quiz_id` | relationship → quizzes | |
| `student_name` | string | self-reported |
| `student_email` | string | self-reported |
| `answers` | array of integers | selected option index per question |
| `score` | integer | computed server-side |
| `total` | integer | denormalized for convenience |
| `percentage` | float | computed server-side |
| `started_at` | datetime | client-reported, used for duration display only |
| `finished_at` | datetime | server-stamped on submission |
| `timed_out` | boolean | true if auto-submitted by the countdown |

---

## 4. Core User Flows

### 4.1 Student — Take Quiz
1. Open quiz link (public, no login required).
2. Read terms/instructions screen.
3. Enter full name + email (client-side validated).
4. Press **Start Work** → timer starts client-side, countdown rendered live.
5. Answer questions one at a time or via a jump grid (reuse UX pattern from the artifact version).
6. On submit (manual) or timeout (automatic): client sends `{ quiz_id, student_name, student_email, answers, started_at, timed_out }` to `/api/submit-attempt`.
7. API route validates the payload server-side, fetches `correct_index` values from Appwrite (never exposed to client before this point), computes score, writes an `attempts` document, and returns `{ score, total, percentage, missed: [...] }` to the client.
8. Results screen renders score + missed-question breakdown using the server's response — not anything computed client-side.

### 4.2 Albert — Dashboard
1. Log into `/admin` via Appwrite Auth.
2. See list of quizzes with aggregate stats (attempt count, average score).
3. Drill into a quiz to see a sortable/filterable table of attempts: name, email, score, %, timed-out flag, finished_at.
4. Export a quiz's attempts to CSV.
5. (Phase 3) Create/edit a quiz and its questions directly from the dashboard, or bulk-import from a docx/JSON file.

---

## 5. Build Phases

- **Phase 1 — Core quiz engine**: public take-quiz flow, Appwrite-backed questions, server-side scoring API route.
- **Phase 2 — Admin dashboard**: session-gated `/admin`, attempts table, CSV export.
- **Phase 3 — Authoring**: admin UI to create/edit quizzes and questions; reuse the docx-parsing pipeline as a one-time import tool for existing question banks (Gerontology, Gynaecology, and future sets).
- **Phase 4 — Polish**: pass/fail thresholds, per-question analytics (hardest questions, common wrong answers), optional shared design tokens with MediCPD (`AppColors`, `AppTypography`, etc.) for visual consistency if the two products should look related.

---

## 6. Trust Model & Known Limitations

- **Student identity is self-reported.** Name/email are not verified — a student could enter false information. If this becomes a problem, a lightweight verification step (e.g. OTP to the email before starting) can be added in a later phase.
- **No anti-cheating measures in v1** — no tab-switch detection, no webcam proctoring, no IP/device fingerprinting. Out of scope unless explicitly requested later.
- **Correct answers are never sent to the client until after submission**, which closes the main integrity gap in the artifact-based version, but a determined student could still screenshot/share questions after taking the exam once — this is an inherent limitation of any browser-based quiz and is considered acceptable for this use case.
- **Timer is enforced client-side** for the countdown display, but the server independently validates `finished_at` against `started_at` + `duration_minutes` before accepting a submission as "on time" vs. "late," so a student can't simply pause or manipulate their local clock to buy extra time.

---

## 7. Deployment Checklist

1. Create Appwrite project (separate from `medicpd_main`, unless deliberately sharing infrastructure).
2. Create the three collections above with matching attribute types and permissions (`attempts` writable by anyone via API route service key; `questions`' `correct_index` never exposed via a public read permission).
3. Push Next.js repo to GitHub.
4. Import repo into Vercel.
5. Set environment variables in Vercel: `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_API_KEY` (server-only, never exposed to client).
6. Deploy, smoke-test the full student flow and the admin dashboard on a fresh Appwrite project before migrating real question banks over.

---

## 8. Open Questions (to revisit)

- Should quizzes require any login at all for students, or stay fully anonymous-with-self-reported-identity as in v1?
- Should `medicpd_main` and this project's Appwrite project be the same project (shared infra) or kept fully separate?
- Is CSV export sufficient for Albert's reporting needs, or is a richer analytics view (charts, pass-rate trends) worth prioritizing earlier?
