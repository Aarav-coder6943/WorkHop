# Database

WorkHop's data layer is defined by one interface — `WorkHopStore`
(`src/lib/db/store.ts`). Everything above it (API routes, matching, interviews)
talks only to that interface, so the storage engine is a swap-in concern.

Two implementations exist:

| Mode       | Engine                          | When it runs                                   |
|------------|---------------------------------|------------------------------------------------|
| `local`    | SQLite via Node's `node:sqlite` | Default. Zero configuration, auto-seeded.       |
| `supabase` | PostgreSQL + RLS                | You implement the adapter + apply the migrations.|

Select the mode with `WORKHOP_DATA_MODE`. The default is `local`.

---

## Local mode (SQLite) — the default

`src/lib/db/local.ts` implements `WorkHopStore` on SQLite using Node's built-in
`node:sqlite` module (no native compilation, no external service).

- The database file defaults to `.data/workhop.sqlite` (override with
  `WORKHOP_DB_PATH`).
- On first access the schema is created and demo data is seeded idempotently
  (`src/lib/seed.ts`). Re-running never duplicates rows.
- Every seeded vacancy and company carries `isSample = true` and is labelled
  **Sample data** in the UI, so demo listings can never be confused with real ones.
- Eight demo accounts are seeded, all `Demo#12345`: `priya@workhop.dev` and six
  more applicants (`simran@`, `gurpreet@`, `aman@`, `jasleen@`, `navraj@`,
  `kiran@…workhop.dev`), plus `ravi@workhop.dev` (employer, owner of all 17
  sample companies). Applications, interview sessions with rule-based reports,
  conversations, notifications, saved jobs and career tasks are seeded on top so
  the pipeline is populated on first run.

Reset the local database at any time:

```bash
npm run db:reset     # deletes the file; next `npm run dev` re-seeds it
```

### Why SQLite and not an in-memory map?

A file-backed store survives dev-server restarts (Turbopack hot-reloads would
otherwise lose state), supports real transactions, and mirrors the PostgreSQL
schema closely enough that the Supabase adapter is a mechanical translation.

---

## Supabase / PostgreSQL mode

No Supabase credentials exist in this environment, so the adapter is
intentionally **not** wired up. The app fails fast with a clear, actionable
error if `WORKHOP_DATA_MODE=supabase` is selected without one — it will never
silently pretend to run against Postgres.

What *is* ready:

- `supabase/migrations/0001_schema.sql` — full schema (tables, enums, indexes,
  constraints) mirroring `src/lib/types.ts`.
- `supabase/migrations/0002_rls.sql` — Row Level Security policies mirroring the
  server-side authorization in `src/lib/authorization.ts`.

### Going live with Supabase

1. **Create a Supabase project** and grab the project URL, anon key and
   service-role key.

2. **Apply the migrations.** Either paste them into the SQL editor in order, or
   use the CLI:

   ```bash
   supabase link --project-ref <your-ref>
   supabase db push        # applies supabase/migrations/*.sql in order
   ```

3. **Implement the adapter.** Create `src/lib/db/supabase.ts` implementing
   `WorkHopStore`. Every method is documented in `src/lib/db/store.ts`. Design
   notes:

   - **Auth.** In Supabase mode, sign-in/registration should go through
     `supabase.auth` (email + password). The `public.users` table stores the
     WorkHop role and profile, keyed by the same `auth.users.id` UUID. The
     `sessions` / `password_resets` tables remain for parity with local mode but
     are unused when Supabase auth is active.
   - **JSON columns.** `skills`, `qualifications`, `employment_types`,
     `work_modes`, `responsibilities`, `requirements`, `strengths` and `gaps`
     are `jsonb`. Map them to the typed arrays/objects in `src/lib/types.ts`.
   - **Geo.** Jobs store `lat` / `lng` as floats plus city/region/country text.
     Candidate profiles store a city-level `current_geo` as `jsonb`. There is
     deliberately **no address column** — city granularity is a hard privacy
     rule, enforced by the schema itself.
   - **Enums.** Postgres enum types mirror the TypeScript unions exactly
     (`application_status`, `job_status`, `work_mode`, …). Keep them in sync if
     you add a status.

4. **Select the adapter** in `src/lib/db/index.ts`:

   ```ts
   if (mode === "supabase") {
     return (globalRef.__workhopStore ??= new SupabaseStore());
   }
   ```

5. **Set the environment variables** (server-side only — never expose the
   service-role key to the browser):

   ```
   WORKHOP_DATA_MODE=supabase
   SUPABASE_URL=...
   SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   ```

---

## Row Level Security

RLS (`supabase/migrations/0002_rls.sql`) is the database backstop for the
application-level authorization in `src/lib/authorization.ts`. The rules:

**Candidates** can read/write only their own profile, applications, saved jobs,
interview sessions/answers/reports, career tasks, notifications and messages.

**Employers** can see:
- their own company + employer profile,
- the vacancies they own (any status),
- applications to their own vacancies,
- the candidate profiles of candidates who applied to their vacancies (and whose
  visibility is not `hidden`),
- interview reports for their own vacancies.

**Published jobs are public** (the map/list view needs them). Draft, paused and
closed jobs are visible only to the owning employer — a draft never leaks.

**Candidate privacy.** Profiles carry city-level location only; there is no
street/address column anywhere in the schema. An employer who has not received
an application from a candidate cannot select that candidate's profile row at
all.

Two helper functions keep the policies readable:

- `public.current_role()` → the caller's `user_role`, from `auth.uid()`.
- `public.current_company_id()` → the caller's company, from `auth.uid()`.

Both are `security definer` so they can be called from policies without
recursive policy evaluation.

---

## Schema overview

```
users ──────────────┬── candidate_profiles
                    └── employer_profiles ── companies
                                                 │
                       jobs ◄────────────────────┘
                        │
                       applications ── application_events
                        │
                       interview_sessions ── interview_questions ── interview_answers
                                                └── interview_reports

saved_jobs (user ⇄ job)
career_tasks (per user)
notifications (per user)
conversations (candidate ⇄ employer, optionally tied to a job/application)
    └── messages
job_reports (trust & safety)
```

### Application lifecycle

Eight statuses, mirrored in `APPLICATION_STATUSES` (`src/lib/validation.ts`):

```
submitted → under_review → interview_invited → interview_completed
          → shortlisted → offer_made
          ↘ rejected        (any point)
          ↘ withdrawn       (candidate-only)
```

- A **candidate** may only move their own application to `withdrawn`.
- An **employer** may move an application to any of six forward statuses
  (`under_review`, `interview_invited`, `interview_completed`, `shortlisted`,
  `offer_made`, `rejected`).
- Every transition writes an `application_events` row (audit trail), so both
  sides always see a timestamped history of what changed and when.

---

## Privacy decisions encoded in the schema

- **No precise candidate addresses.** `candidate_profiles.current_geo` is a
  city-level point; there is no street, postal-code or landmark column.
- **Sample data is first-class.** `jobs.is_sample` and `companies.is_sample`
  are real columns, not a UI-only badge, so any consumer (API, export, mobile
  client) can filter or label them.
- **Consent is recorded, not assumed.** `interview_sessions.consent_given` is a
  required boolean, and the insert policy enforces `consent_given = true`.
- **AI reports are advisory.** `interview_reports.advisory` is always `true`
  and `generated_by` records whether the text came from an LLM (`ai`) or the
  deterministic engine (`rule-based`).
