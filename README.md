# QuizApp

Next.js (App Router) + Appwrite quiz platform. See `docs/` for the full
planning docs:

## Site map

**Public**
- `/` — home; lists every published quiz, links into `/quiz/[slug]`, and
  links to `/admin/login`
- `/quiz/[slug]` — the timed quiz-taking flow; falls back to a friendly
  404 (linking back to `/`) for a bad/unpublished slug

**Admin** (all gated behind `/admin/login`; `AdminNav` links Dashboard ⇄
Quizzes ⇄ View site, plus Log out, on every admin page)
- `/admin/login`
- `/admin` — dashboard: quiz list with attempt counts/avg score, New quiz
- `/admin/quizzes` — full quiz list (draft + published), New quiz
- `/admin/quizzes/new` — create form
- `/admin/quizzes/[quizId]` — edit a quiz's own fields, delete it, and
  jump into Questions / Attempts / a live preview
- `/admin/quizzes/[quizId]/questions` — add/edit/delete the question bank
- `/admin/quizzes/[quizId]/attempts` — per-quiz submissions + CSV export

Every admin sub-page carries a breadcrumb back up the chain
(Dashboard → Quizzes → quiz title → Questions/Attempts), and quiz
deletion/not-found cases redirect back to `/admin/quizzes` instead of
dead-ending.

- `docs/quiz-platform-decisions.md` — architecture & decisions
- `docs/quiz-platform-db-schema.md` — Appwrite collection schema
- `docs/quiz-platform-folder-structure.md` — this folder structure, explained

## Setup

1. `cp .env.example .env.local` and fill in your Appwrite endpoint, project
   ID, and server API key.
2. `npm install`
3. `npm run dev`

## Scripts

- `npm run dev` — local dev server
- `npm run build` / `npm run start` — production build
- `npm run typecheck` — `tsc --noEmit`
- `npm run import-questions -- --quiz-id=<id> --file=<path>` — bulk-import
  a legacy question-bank JSON file into Appwrite

## Appwrite project config

`appwrite/appwrite.config.json` is the Appwrite CLI config (`appwrite deploy`)
describing the database, collections, indexes, permissions, and the
`quizapp-worker` Cloud Function, matching `docs/quiz-platform-db-schema.md`.
