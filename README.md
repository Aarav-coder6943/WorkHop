# WorkHop

**Your skills. Your location. Your next opportunity.**

WorkHop is an AI-powered, map-based employment platform. The map is the product: candidates
find real, geolocated vacancies on an interactive MapLibre map, filter them by profession,
experience, employment type, salary and distance, and apply with a transparent AI match
explanation. Employers post vacancies, review applicants, and — with the candidate's explicit
consent — run AI preliminary text interviews that produce evidence-based advisory reports.

Built with Next.js (App Router), React, TypeScript, Tailwind CSS, Motion and MapLibre GL.
Runs out of the box on a local SQLite store with seeded demo data and **zero external
credentials**. A Supabase/PostgreSQL adapter (schema + Row Level Security policies) is
documented and ready to wire in.

---


## Screenshots

![WorkHop - login screen with demo accounts](docs/screenshots/workhop.png)

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

That's it. The first run auto-creates `.data/workhop.sqlite` and seeds it with sample
companies, vacancies and demo accounts. The sample dataset is built around the CMC Hospital
area of **Ludhiana, Punjab** — the map opens on that hub, framing 107 sample vacancies (42 in
Ludhiana alone) — and carries a full seeded hiring pipeline: 31 applications spanning all
8 statuses, interview sessions with advisory reports, messages, notifications, saved jobs
and career tasks.

### Demo accounts

| Role      | Email                 | Password    |
|-----------|-----------------------|-------------|
| Candidate | `priya@workhop.dev`   | `Demo#12345`|
| Employer  | `ravi@workhop.dev`    | `Demo#12345`|

Six more seeded applicants share the same password and show populated pipelines from the
candidate side: `simran@workhop.dev`, `gurpreet@workhop.dev`, `aman@workhop.dev`,
`jasleen@workhop.dev`, `navraj@workhop.dev`, `kiran@workhop.dev`.

The employer account owns all **17 sample companies**, so the dashboard aggregates every
sample pipeline in one place. Log in as `kiran@workhop.dev` to walk a judge through the
live consent → questions → report interview flow (his invitation has no session yet on
purpose).

Every seeded vacancy and company is labelled **Sample data** throughout the UI, so demo
listings are never mistaken for live jobs.

### The end-to-end flow (Definition of Done)

Register → land on the map → filter by profession/city/salary → click a marker → read the AI
match breakdown → **Apply** → track the application under *Applications* (8 statuses) →
employer reviews, updates status, invites the candidate to an AI preliminary interview →
candidate gives consent, answers, reads the advisory report → both sides message each other →
profile stays editable throughout.

---

## Scripts

| Command             | What it does                                                        |
|---------------------|---------------------------------------------------------------------|
| `npm run dev`       | Start the dev server (Turbopack). Vendors MapLibre first.            |
| `npm run build`     | Production build. Vendors MapLibre first.                            |
| `npm start`         | Serve the production build.                                          |
| `npm run typecheck` | `tsc --noEmit` — strict TypeScript check.                            |
| `npm run lint`      | ESLint (Next.js core-web-vitals + TypeScript, flat config).         |
| `npm test`          | Vitest unit tests (matching, interviews, rate-limit, validation, seed). |
| `npm run test:watch`| Vitest in watch mode.                                               |
| `npm run smoke`     | 56-check API smoke suite against a running dev server.               |
| `npm run db:reset`  | Delete the local SQLite file (next dev re-seeds it).                 |
| `npm run vendor`    | Copy MapLibre GL dist files into `public/vendor/maplibre/`.          |

Run the smoke suite in a second terminal while `npm run dev` is running:

```bash
npm run smoke
```

---

## Architecture at a glance

```
src/
  app/                    Next.js App Router pages + API routes
    api/                  ~30 route handlers (auth, jobs, applications, interviews, …)
    map/                  the interactive map (primary screen)
    jobs/[id]/            vacancy detail + AI match panel
    applications/         candidate list + shared detail (withdraw / status updates)
    employer/             dashboard, vacancies, applicant list, create/edit job, profile
    interview/[id]/       consent → questions → advisory report
    career/, saved/, messages/, profile/
  components/             MapView, AppShell, JobForm, LocationPicker, ui primitives
  lib/
    matching.ts           transparent 100-point match engine (profession/skills/… )
    interview.ts          question generator + deterministic evidence-based report
    ai.ts                 interchangeable LLM provider (OpenAI-compatible) w/ fallback
    db/
      store.ts            WorkHopStore interface (the swap point for Supabase)
      local.ts            SQLite implementation (node:sqlite) — what runs by default
    seed.ts               idempotent demo data (sample-flagged)
    validation.ts         Zod schemas shared by client + server
    authorization.ts      row-level authorization helpers used by route handlers
supabase/migrations/      0001_schema.sql + 0002_rls.sql (Postgres + RLS)
docs/                     DATABASE.md, MAPS.md
```

**Data layer.** Every read/write goes through the `WorkHopStore` interface
(`src/lib/db/store.ts`). The default implementation is SQLite via Node's built-in
`node:sqlite` (no native build step). To run on Supabase, implement the same interface against
Postgres and select it in `src/lib/db/index.ts` — see [`docs/DATABASE.md`](docs/DATABASE.md).
Authorization is enforced in the route handlers and *also* by Postgres RLS policies, so a bug
in one layer is backstopped by the other.

**AI.** The LLM provider (`src/lib/ai.ts`) talks to any OpenAI-compatible chat-completions
endpoint. If no key is configured — or the call fails / returns invalid JSON — every feature
falls back to a deterministic rule-based engine and labels its output `rule-based`. AI-generated
text is never the only signal, and rule-based text is never dressed up as AI.

**Map.** MapLibre GL is served as static assets (`public/vendor/maplibre/`) and loaded at
runtime, because Turbopack mis-lexes MapLibre's worker-bootstrap Blob template as a dynamic
`import()`. See [`docs/MAPS.md`](docs/MAPS.md).

---

## Design

Warm, calm and premium — a beige-and-olive palette designed for long browsing sessions.

| Token           | Value     | Use                          |
|-----------------|-----------|------------------------------|
| `canvas`        | `#F3EBDD` | page background              |
| `surface`       | `#FFFDF7` | cards / panels               |
| `ink`           | `#302D29` | primary text                 |
| `ink-soft`      | `#817568` | secondary text               |
| `primary`       | `#596747` | primary actions / accents    |
| `line`          | `#D8CCBA` | borders                      |
| `accent`        | `#B65F37` | highlights / warnings        |
| `danger`        | `#A33D2F` | destructive actions          |

Typography: Inter / DM Sans. Responsive down to mobile; a bottom tab bar replaces the sidebar
on small screens. Every marker carries a profession colour **and** a 2–3 letter code (plus an
emoji in lists/legend), so the map is readable without relying on colour alone.

**35 professions** across Healthcare, Technology, Education, Engineering, Business, Creative,
Skilled trades and Other — each with a distinct colour, code and icon.

---

## Honesty & safety by design

- **No fabricated vacancies.** Every marker is a real job record with a valid, city-level
  coordinate. There is no "example job" generator in the live path.
- **Sample data is labelled.** Seeded demo rows carry `isSample` and render a *Sample data*
  badge everywhere they appear.
- **No precise addresses.** Candidate locations are city-level only. There is no street or
  address column anywhere in the schema.
- **No privileged keys in the browser.** LLM keys and Supabase service-role keys are read
  only in server code. The client talks to same-origin API routes.
- **AI is advisory, evidence-based and consented.** Interview reports quote the candidate's
  own answers, never assess protected characteristics (appearance, accent, age, health,
  beliefs, …), and always carry `advisory: true` plus a `source` (`ai` or `rule-based`).
- **Transparent matching.** The match score is a deterministic 100-point breakdown the
  candidate (and employer) can read component by component.

---

## Environment variables

Everything has a dev-safe default; the app runs with **no** `.env` file at all.

| Variable               | Default                              | Purpose                                        |
|------------------------|--------------------------------------|------------------------------------------------|
| `WORKHOP_DATA_MODE`    | `local`                              | `local` (SQLite) or `supabase` (adapter required). |
| `WORKHOP_DB_PATH`      | `.data/workhop.sqlite`               | SQLite file location (local mode).             |
| `LLM_API_KEY`          | *(unset — rule-based fallback)*      | Enables AI insights when set.                  |
| `LLM_BASE_URL`         | `https://api.openai.com/v1`          | Any OpenAI-compatible endpoint.                |
| `LLM_MODEL`            | `gpt-4o-mini`                        | Model name.                                    |
| `LLM_MAX_TOKENS`       | `700`                                | Response budget.                               |
| `SUPABASE_URL`         | *(unset)*                            | Required only in `supabase` mode.              |
| `SUPABASE_ANON_KEY`    | *(unset)*                            | Required only in `supabase` mode.              |
| `SUPABASE_SERVICE_ROLE_KEY` | *(unset)*                         | Server-only; required only in `supabase` mode. |

Copy `.env.example` to `.env.local` and fill in what you need.

---

## Switching to Supabase / PostgreSQL

1. Create a Supabase project.
2. Apply `supabase/migrations/0001_schema.sql` then `0002_rls.sql`
   (SQL editor, or `supabase db push`).
3. Implement the `WorkHopStore` interface against Supabase
   (`src/lib/db/store.ts` documents every method).
4. Select it in `src/lib/db/index.ts` when `WORKHOP_DATA_MODE=supabase`.
5. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

The app fails fast with a clear message if `supabase` mode is selected without an adapter,
rather than silently pretending to run. Full walkthrough: [`docs/DATABASE.md`](docs/DATABASE.md).

---

## Testing

```bash
npm test          # unit tests (vitest)
npm run smoke     # API smoke suite (needs a running dev server)
```

Unit tests cover the transparent match engine, interview question/report generation (including
that questions and reports never mention protected characteristics), the sliding-window rate
limiter, every Zod validation schema, profession-catalogue integrity (unique colours/codes) and
seed idempotency.

The smoke suite (`scripts/smoke.mjs`) exercises the real HTTP API end-to-end: auth, job search
and every filter, apply, save, status transitions, profile, recommendations, notifications and
the interview flow.

---

## License

MIT.

---

**About the author:** I'm Aarav, a 15-year-old developer, and this project is one of my self-taught experiments. Found a bug or have an idea? Open an issue — I'd love to hear it.