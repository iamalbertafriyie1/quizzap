# Quiz Platform — Database Schema (Appwrite)

**Database ID:** `quizapp_main` (new Appwrite project/database, kept separate from `medicpd_main` unless you decide otherwise)
**Last updated:** 2026-12-08

This schema implements the data model from the decisions doc, with exact Appwrite attribute types, sizes, indexes, and permissions. Field names use snake_case to match Appwrite convention and your existing MediCPD collections.

---

## Collection: `quizzes`

| Attribute            | Type     | Size/Range | Required | Default | Notes                                                                                                                                                                |
| -------------------- | -------- | ---------- | -------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`              | string   | 200        | yes      | —       | e.g. "Gerontology & Home-Based Nursing"                                                                                                                              |
| `subject`            | string   | 100        | yes      | —       | grouping/filter key, e.g. "Gerontology"                                                                                                                              |
| `slug`               | string   | 100        | yes      | —       | URL-safe identifier, unique, used in the public quiz link                                                                                                            |
| `duration_minutes`   | integer  | 1–480      | yes      | 90      |                                                                                                                                                                      |
| `is_published`       | boolean  | —          | yes      | false   | whether the admin has opened the quiz for attempts; every quiz (draft or published) is always visible on the public list — this only gates whether it can be _taken_ |
| `is_paused`          | boolean  | —          | yes      | false   | temporary, reversible stop on an otherwise-published quiz; overrides `is_published` — see `lib/quizAvailability.ts`                                                  |
| `pass_threshold_pct` | integer  | 0–100      | no       | null    | optional, for Phase 4 pass/fail                                                                                                                                      |
| `created_at`         | datetime | —          | yes      | now()   |                                                                                                                                                                      |
| `updated_at`         | datetime | —          | yes      | now()   |                                                                                                                                                                      |

**Indexes:**

- `idx_slug` — unique index on `slug` (used to resolve the public quiz URL)
- `idx_subject` — key index on `subject` (dashboard filtering)

**Permissions:**

- Read: `any` — every quiz (draft, published, or paused) is listed on the public home page so students can see what exists; `is_published`/`is_paused` only gate whether it can be _attempted_ (see `lib/quizAvailability.ts`), enforced in the questions and submit-attempt API routes, not by hiding rows
- Create/Update/Delete: `users` with the `admin` label only (see §Auth below)

---

## Collection: `questions`

| Attribute        | Type    | Size/Range          | Required | Default | Notes                                                                                                    |
| ---------------- | ------- | ------------------- | -------- | ------- | -------------------------------------------------------------------------------------------------------- |
| `quiz_id`        | string  | 36                  | yes      | —       | relationship to `quizzes.$id`; use Appwrite relationship attribute if preferred over a plain string      |
| `question_text`  | string  | 2000                | yes      | —       |                                                                                                          |
| `option_a`       | string  | 500                 | yes      | —       | flat fields instead of an array keep server-side lookups simple and avoid exposing array index ambiguity |
| `option_b`       | string  | 500                 | yes      | —       |                                                                                                          |
| `option_c`       | string  | 500                 | yes      | —       |                                                                                                          |
| `option_d`       | string  | 500                 | no       | —       | optional — a question can have 4 or 5 options                                                            |
| `option_e`       | string  | 500                 | no       | —       | optional — only present on 5-option questions                                                            |
| `correct_option` | enum    | `A`,`B`,`C`,`D`,`E` | yes      | —       | **never included in any client-facing read response pre-submission — see §Permissions below**            |
| `explanation`    | string  | 1000                | no       | —       | shown only after scoring                                                                                 |
| `order`          | integer | 1–1000              | yes      | —       | display/shuffle-source order                                                                             |

**Indexes:**

- `idx_quiz_id` — key index on `quiz_id` (fetch all questions for a quiz)
- `idx_quiz_order` — compound index on (`quiz_id`, `order`) for ordered fetch

**Permissions — the critical part:**

- **No `any` or public read permission on this collection at all.** Only the server (via the Appwrite API key, server-side only, never shipped to the client) and `admin`-labelled users can read `questions` directly, including `correct_option`.
- The public-facing take-quiz page must **never** query this collection directly from client code. Instead:
  - A dedicated API route (`/api/quiz/[slug]/questions`) runs server-side, strips `correct_option` and `explanation` before returning questions to the browser.
  - The submission endpoint (`/api/submit-attempt`) is the only place `correct_option` is read and compared, server-side.
- Create/Update/Delete: `admin`-labelled users only.

---

## Collection: `attempts`

| Attribute       | Type     | Size/Range | Required | Default | Notes                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------- | -------- | ---------- | -------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quiz_id`       | string   | 36         | yes      | —       | relationship to `quizzes.$id`                                                                                                                                                                                                                                                                                                                                                                 |
| `student_name`  | string   | 200        | yes      | —       | self-reported                                                                                                                                                                                                                                                                                                                                                                                 |
| `student_email` | string   | 254        | yes      | —       | self-reported; validate format client- and server-side                                                                                                                                                                                                                                                                                                                                        |
| `answers`       | string   | 10000      | yes      | —       | JSON-encoded array of selected options, e.g. `["A","C",null,"B",...]`; stored as a string since Appwrite arrays of mixed/nullable primitives are awkward — parse/stringify at the API boundary                                                                                                                                                                                                |
| `score`         | integer  | 0–1000     | yes      | —       | computed server-side, never trust a client-submitted score                                                                                                                                                                                                                                                                                                                                    |
| `total`         | integer  | 1–1000     | yes      | —       | denormalized question count at time of attempt                                                                                                                                                                                                                                                                                                                                                |
| `percentage`    | float    | 0–100      | yes      | —       | computed server-side                                                                                                                                                                                                                                                                                                                                                                          |
| `timed_out`     | boolean  | —          | yes      | false   | true if the server determined the attempt exceeded `duration_minutes`                                                                                                                                                                                                                                                                                                                         |
| `tab_switches`  | integer  | 0–10000    | no       | 0       | client-reported count of times the student's tab lost focus/visibility during the quiz phase; a deterrent/signal shown to the admin, not used for automatic scoring or blocking. Not required at the Appwrite level (Appwrite doesn't allow a default on a required attribute) — same pattern as `timed_out` above; the API route and validation still treat it as always-present in practice |
| `started_at`    | datetime | —          | yes      | —       | client-reported, used for duration display only — not trusted for timing enforcement                                                                                                                                                                                                                                                                                                          |
| `finished_at`   | datetime | —          | yes      | now()   | **server-stamped**, authoritative for timing enforcement                                                                                                                                                                                                                                                                                                                                      |

**Indexes:**

- `idx_quiz_id` — key index on `quiz_id` (dashboard: all attempts for a quiz)
- `idx_quiz_finished` — compound index on (`quiz_id`, `finished_at`) for sorted dashboard views
- `idx_email` — key index on `student_email` (optional: look up a student's history across quizzes)

**Permissions:**

- Create: `any` — but **only through the `/api/submit-attempt` server route**, which uses the server API key to write, after it has independently computed `score`, `percentage`, and `finished_at`. The client itself should have no direct create permission on this collection if you want to fully prevent a forged submission; if Appwrite's permission model requires some client-side create permission for your chosen SDK pattern, restrict it to a scoped API key used only inside the serverless function, not a key or permission exposed to the browser.
- Read: `admin`-labelled users only — students never read back other attempts, and do not need read access to their own row either, since the submission API returns the score directly in its response rather than requiring a follow-up read.
- Update/Delete: `admin`-labelled users only (e.g. for correcting a data-entry error); attempts should otherwise be treated as immutable records.

---

## Auth / Labels

- Use Appwrite's built-in **Teams** or **Labels** feature to mark your own account(s) as `admin`.
- All collection permissions above that say "`admin`-labelled users" should reference that label/team, not individual user IDs, so you can add co-administrators later without touching permissions again.
- Students are never created as Appwrite users in v1 — their identity is just two plain strings (`student_name`, `student_email`) stored on the `attempts` document. If you later want authenticated students (so they can see their own history, retake policies, etc.), that's a schema addition, not a rework: add a `user_id` attribute to `attempts` and switch student auth on.

---

## Server-side scoring logic (reference, not code to paste verbatim)

```
POST /api/submit-attempt
body: { quiz_id, student_name, student_email, answers, started_at, timed_out }

1. Fetch quiz by quiz_id (server-side, using API key) → get duration_minutes
2. Fetch all questions for quiz_id (server-side) → get correct_option per question, in order
3. Compare client's `answers` array against `correct_option` per question → compute score, total, percentage
4. Compute finished_at = now()
5. Cross-check: if (finished_at - started_at) > duration_minutes + grace_period, force timed_out = true regardless of what client sent
6. Write attempts document (server-side, API key)
7. Return { score, total, percentage, missed: [{ question_text, your_answer, correct_answer, explanation }, ...] } to client
```

This keeps every trust-sensitive computation (score, timing, correctness) on the server, closing the gaps the artifact version had.

---

## Migration note (adding `tab_switches` to an existing `attempts` table)

The `tab_switches` column is already declared in `appwrite.config.json`
(on the `attempts` table, right after `timed_out`), so this ships the same
way every other schema change does:

```
appwrite push tables
```

Pick `attempts` when prompted (or pass `--all` / the table id, per however
you normally run this). No manual console step needed. Wait for the new
column's status to flip from "processing" to "available" in the console
or via `appwrite tables-db list-columns` before testing a live submission —
submissions will 400 until it's live.

No backfill needed for existing rows — this is a forward-only addition; old
attempts simply won't have the column populated (it'll show as the table's
existing empty-state placeholder, the same `—` used elsewhere).

## Migration note (from existing question banks)

The Gerontology and Gynaecology question JSON already produced during the artifact build (`question`, `options.A–D`, `correct`, `explanation`) maps directly onto the `questions` collection above — `options.A` → `option_a`, etc., `correct` → `correct_option`. A one-time import script (Node.js, using the Appwrite server SDK) can loop over that JSON and create documents, rather than re-parsing the docx files again.
