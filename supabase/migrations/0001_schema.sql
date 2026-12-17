-- WorkHop — initial schema (PostgreSQL / Supabase)
--
-- This migration mirrors the domain types in `src/lib/types.ts` and the
-- `WorkHopStore` interface in `src/lib/db/store.ts`. It is written so that a
-- Supabase adapter can implement `WorkHopStore` against these tables 1:1.
--
-- The local development build runs on SQLite (`src/lib/db/local.ts`) and does
-- not read this file. Apply it only when you switch `WORKHOP_DATA_MODE` to
-- `supabase` and wire up the adapter. See `docs/DATABASE.md`.
--
-- Conventions:
--   * UUID primary keys (`gen_random_uuid()`).
--   * `created_at` / `updated_at` are `timestamptz`.
--   * Enumerated values use Postgres `ENUM` types (mirrored in TS unions).
--   * Candidate locations are city-level only — no address columns exist.

-- ---------------------------------------------------------------------------
-- Enumerations
-- ---------------------------------------------------------------------------
do $$ begin
  create type user_role as enum ('candidate', 'employer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type experience_level as enum ('entry','junior','mid','senior','lead','executive');
exception when duplicate_object then null; end $$;

do $$ begin
  create type employment_type as enum ('full_time','part_time','contract','internship','freelance');
exception when duplicate_object then null; end $$;

do $$ begin
  create type work_mode as enum ('remote','hybrid','onsite');
exception when duplicate_object then null; end $$;

do $$ begin
  create type job_status as enum ('draft','published','paused','closed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type application_status as enum (
    'submitted','under_review','interview_invited','interview_completed',
    'shortlisted','offer_made','rejected','withdrawn'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type verification_status as enum ('unverified','pending','verified');
exception when duplicate_object then null; end $$;

do $$ begin
  create type interview_session_status as enum ('in_progress','completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type interview_recommendation as enum ('proceed','review','not_enough_evidence');
exception when duplicate_object then null; end $$;

do $$ begin
  create type career_task_status as enum ('suggested','in_progress','completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type job_report_status as enum ('open','reviewed','actioned');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Users
--
-- In a Supabase deployment, authentication is handled by `auth.users`. This
-- table stores the WorkHop-specific profile for each auth user and is keyed by
-- the same UUID. The RLS policies below use `auth.uid()` to scope access.
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id             uuid primary key references auth.users (id) on delete cascade,
  email          text not null unique,
  role           user_role not null,
  email_verified boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Sessions (for the built-in token auth used in local mode; kept for parity)
-- ---------------------------------------------------------------------------
create table if not exists public.sessions (
  token      text primary key,
  user_id    uuid not null references public.users (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_id_idx on public.sessions (user_id);

-- ---------------------------------------------------------------------------
-- Password reset tokens
-- ---------------------------------------------------------------------------
create table if not exists public.password_resets (
  token      text primary key,
  user_id    uuid not null references public.users (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Candidate profiles
-- ---------------------------------------------------------------------------
create table if not exists public.candidate_profiles (
  user_id             uuid primary key references public.users (id) on delete cascade,
  full_name           text not null default '',
  profession          text not null default '',
  experience_level    experience_level not null default 'entry',
  years_experience    integer not null default 0 check (years_experience between 0 and 50),
  -- City-level location only. There is deliberately no street/address column.
  current_city        text not null default '',
  current_geo         jsonb,
  preferred_location  text not null default '',
  preferred_geo       jsonb,
  headline            text not null default '',
  bio                 text not null default '',
  skills              jsonb not null default '[]'::jsonb,
  qualifications      jsonb not null default '[]'::jsonb,
  employment_types    jsonb not null default '[]'::jsonb,
  work_modes          jsonb not null default '[]'::jsonb,
  min_salary          integer,
  availability        text not null default 'open'
                        check (availability in ('immediate','within_month','within_quarter','open')),
  resume_url          text not null default '',
  portfolio_url       text not null default '',
  profile_visibility  text not null default 'employers'
                        check (profile_visibility in ('hidden','employers','all')),
  ai_interview_consent boolean not null default false,
  onboarding_complete  boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Companies & employer profiles
-- ---------------------------------------------------------------------------
create table if not exists public.companies (
  id                 uuid primary key default gen_random_uuid(),
  owner_user_id      uuid not null unique references public.users (id) on delete cascade,
  name               text not null,
  legal_name         text not null default '',
  description        text not null default '',
  website            text not null default '',
  industry           text not null default '',
  size               text not null default '',
  city               text not null default '',
  country            text not null default '',
  geo                jsonb,
  verification_status verification_status not null default 'unverified',
  is_sample          boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists public.employer_profiles (
  user_id    uuid primary key references public.users (id) on delete cascade,
  full_name  text not null default '',
  job_title  text not null default '',
  company_id uuid references public.companies (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Jobs (vacancies)
-- ---------------------------------------------------------------------------
create table if not exists public.jobs (
  id                   uuid primary key default gen_random_uuid(),
  company_id           uuid not null references public.companies (id) on delete cascade,
  created_by           uuid not null references public.users (id) on delete cascade,
  title                text not null,
  profession           text not null,
  description          text not null,
  responsibilities     jsonb not null default '[]'::jsonb,
  requirements         jsonb not null default '[]'::jsonb,
  skills               jsonb not null default '[]'::jsonb,
  experience_level     experience_level not null default 'mid',
  min_experience_years integer not null default 0,
  employment_type      employment_type not null default 'full_time',
  work_mode            work_mode not null default 'onsite',
  city                 text not null,
  region               text not null default '',
  country              text not null default '',
  -- City-level coordinate for the map marker.
  lat                  double precision not null,
  lng                  double precision not null,
  salary_min           integer,
  salary_max           integer,
  currency             text not null default 'INR',
  salary_period        text not null default 'year' check (salary_period in ('year','month')),
  openings             integer not null default 1 check (openings between 1 and 99),
  status               job_status not null default 'draft',
  interview_enabled    boolean not null default true,
  application_deadline timestamptz,
  published_at         timestamptz,
  is_sample            boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  -- Sanity: an inverted salary range is never valid.
  constraint salary_range_valid check (salary_min is null or salary_max is null or salary_min <= salary_max)
);
create index if not exists jobs_status_idx       on public.jobs (status);
create index if not exists jobs_profession_idx   on public.jobs (profession);
create index if not exists jobs_company_id_idx   on public.jobs (company_id);
create index if not exists jobs_geo_idx          on public.jobs (lat, lng);

-- ---------------------------------------------------------------------------
-- Applications
-- ---------------------------------------------------------------------------
create table if not exists public.applications (
  id               uuid primary key default gen_random_uuid(),
  job_id           uuid not null references public.jobs (id) on delete cascade,
  candidate_user_id uuid not null references public.users (id) on delete cascade,
  status           application_status not null default 'submitted',
  cover_letter     text not null default '',
  match_score      integer,
  match_summary    text not null default '',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- One application per candidate per vacancy.
  unique (job_id, candidate_user_id)
);
create index if not exists applications_candidate_idx on public.applications (candidate_user_id);
create index if not exists applications_job_id_idx    on public.applications (job_id);

create table if not exists public.application_events (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  from_status    application_status,
  to_status      application_status not null,
  actor_user_id  uuid not null references public.users (id) on delete cascade,
  note           text not null default '',
  created_at     timestamptz not null default now()
);
create index if not exists application_events_app_idx on public.application_events (application_id);

-- ---------------------------------------------------------------------------
-- Saved jobs
-- ---------------------------------------------------------------------------
create table if not exists public.saved_jobs (
  user_id    uuid not null references public.users (id) on delete cascade,
  job_id     uuid not null references public.jobs (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, job_id)
);

-- ---------------------------------------------------------------------------
-- AI preliminary interviews
-- ---------------------------------------------------------------------------
create table if not exists public.interview_sessions (
  id                uuid primary key default gen_random_uuid(),
  application_id    uuid not null unique references public.applications (id) on delete cascade,
  job_id            uuid not null references public.jobs (id) on delete cascade,
  candidate_user_id uuid not null references public.users (id) on delete cascade,
  consent_given     boolean not null default false,
  status            interview_session_status not null default 'in_progress',
  current_question  integer not null default 0,
  started_at        timestamptz not null default now(),
  completed_at      timestamptz
);

create table if not exists public.interview_questions (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.interview_sessions (id) on delete cascade,
  order_index  integer not null,
  question     text not null,
  category     text not null default '',
  unique (session_id, order_index)
);

create table if not exists public.interview_answers (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null unique references public.interview_questions (id) on delete cascade,
  answer      text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.interview_reports (
  id                uuid primary key default gen_random_uuid(),
  session_id        uuid not null unique references public.interview_sessions (id) on delete cascade,
  summary           text not null default '',
  strengths         jsonb not null default '[]'::jsonb,
  gaps              jsonb not null default '[]'::jsonb,
  recommendation    interview_recommendation not null default 'not_enough_evidence',
  evidence_coverage integer not null default 0,
  generated_by      text not null default 'rule-based' check (generated_by in ('ai','rule-based')),
  advisory          boolean not null default true,
  created_at        timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Career development
-- ---------------------------------------------------------------------------
create table if not exists public.career_tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  skill       text not null,
  target_role text not null default '',
  activity    text not null default '',
  rationale   text not null default '',
  status      career_task_status not null default 'suggested',
  evidence    text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists career_tasks_user_idx on public.career_tasks (user_id);

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  type       text not null default 'system',
  title      text not null,
  body       text not null default '',
  link       text not null default '',
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Messaging
-- ---------------------------------------------------------------------------
create table if not exists public.conversations (
  id                uuid primary key default gen_random_uuid(),
  job_id            uuid references public.jobs (id) on delete set null,
  application_id    uuid references public.applications (id) on delete set null,
  candidate_user_id uuid not null references public.users (id) on delete cascade,
  employer_user_id  uuid not null references public.users (id) on delete cascade,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists conversations_candidate_idx on public.conversations (candidate_user_id);
create index if not exists conversations_employer_idx  on public.conversations (employer_user_id);

create table if not exists public.messages (
  id                uuid primary key default gen_random_uuid(),
  conversation_id   uuid not null references public.conversations (id) on delete cascade,
  sender_user_id    uuid not null references public.users (id) on delete cascade,
  body              text not null,
  read_at           timestamptz,
  created_at        timestamptz not null default now()
);
create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);

-- ---------------------------------------------------------------------------
-- Trust & safety — job reports
-- ---------------------------------------------------------------------------
create table if not exists public.job_reports (
  id               uuid primary key default gen_random_uuid(),
  job_id           uuid not null references public.jobs (id) on delete cascade,
  reporter_user_id uuid not null references public.users (id) on delete cascade,
  reason           text not null,
  details          text not null default '',
  status           job_report_status not null default 'open',
  created_at       timestamptz not null default now()
);
create index if not exists job_reports_job_idx on public.job_reports (job_id);
