/**
 * SQLite schema for the local development/demo data mode.
 *
 * The production schema (PostgreSQL / Supabase) with Row Level Security lives in
 * `supabase/migrations/`. Both schemas use identical table and column concepts
 * so the repository layer maps 1:1.
 */

export const SQLITE_SCHEMA = /* sql */ `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  email           TEXT NOT NULL COLLATE NOCASE,
  password_hash   TEXT NOT NULL,
  role            TEXT NOT NULL CHECK (role IN ('candidate','employer','admin')),
  email_verified  INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  deleted_at      TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users(email);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS password_resets (
  token      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS candidate_profiles (
  user_id             TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name           TEXT NOT NULL DEFAULT '',
  profession          TEXT NOT NULL DEFAULT '',
  experience_level    TEXT NOT NULL DEFAULT 'entry',
  years_experience    INTEGER NOT NULL DEFAULT 0,
  current_city        TEXT NOT NULL DEFAULT '',
  current_lat         REAL,
  current_lng         REAL,
  preferred_location  TEXT NOT NULL DEFAULT '',
  preferred_lat       REAL,
  preferred_lng       REAL,
  headline            TEXT NOT NULL DEFAULT '',
  bio                 TEXT NOT NULL DEFAULT '',
  skills              TEXT NOT NULL DEFAULT '[]',
  qualifications      TEXT NOT NULL DEFAULT '[]',
  employment_types    TEXT NOT NULL DEFAULT '[]',
  work_modes          TEXT NOT NULL DEFAULT '[]',
  min_salary          INTEGER,
  availability        TEXT NOT NULL DEFAULT 'open',
  resume_url          TEXT NOT NULL DEFAULT '',
  portfolio_url       TEXT NOT NULL DEFAULT '',
  profile_visibility  TEXT NOT NULL DEFAULT 'employers',
  ai_interview_consent INTEGER NOT NULL DEFAULT 0,
  onboarding_complete INTEGER NOT NULL DEFAULT 0,
  updated_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS companies (
  id                 TEXT PRIMARY KEY,
  owner_user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name               TEXT NOT NULL,
  legal_name         TEXT NOT NULL DEFAULT '',
  description        TEXT NOT NULL DEFAULT '',
  website            TEXT NOT NULL DEFAULT '',
  industry           TEXT NOT NULL DEFAULT '',
  size               TEXT NOT NULL DEFAULT '',
  city               TEXT NOT NULL DEFAULT '',
  country            TEXT NOT NULL DEFAULT '',
  lat                REAL,
  lng                REAL,
  verification_status TEXT NOT NULL DEFAULT 'unverified',
  is_sample          INTEGER NOT NULL DEFAULT 0,
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS companies_owner_idx ON companies(owner_user_id);

CREATE TABLE IF NOT EXISTS employer_profiles (
  user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name  TEXT NOT NULL DEFAULT '',
  job_title  TEXT NOT NULL DEFAULT '',
  company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id                  TEXT PRIMARY KEY,
  company_id          TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  created_by          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title               TEXT NOT NULL,
  profession          TEXT NOT NULL,
  description         TEXT NOT NULL DEFAULT '',
  responsibilities    TEXT NOT NULL DEFAULT '[]',
  requirements        TEXT NOT NULL DEFAULT '[]',
  skills              TEXT NOT NULL DEFAULT '[]',
  experience_level    TEXT NOT NULL DEFAULT 'entry',
  min_experience_years INTEGER NOT NULL DEFAULT 0,
  employment_type     TEXT NOT NULL DEFAULT 'full_time',
  work_mode           TEXT NOT NULL DEFAULT 'onsite',
  city                TEXT NOT NULL,
  region              TEXT NOT NULL DEFAULT '',
  country             TEXT NOT NULL DEFAULT '',
  lat                 REAL NOT NULL,
  lng                 REAL NOT NULL,
  salary_min          INTEGER,
  salary_max          INTEGER,
  currency            TEXT NOT NULL DEFAULT 'INR',
  salary_period       TEXT NOT NULL DEFAULT 'year',
  openings            INTEGER NOT NULL DEFAULT 1,
  status              TEXT NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft','published','paused','closed')),
  interview_enabled   INTEGER NOT NULL DEFAULT 1,
  application_deadline TEXT,
  published_at        TEXT,
  is_sample           INTEGER NOT NULL DEFAULT 0,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS jobs_status_profession_idx ON jobs(status, profession);
CREATE INDEX IF NOT EXISTS jobs_company_idx ON jobs(company_id);
CREATE INDEX IF NOT EXISTS jobs_city_idx ON jobs(city);

CREATE TABLE IF NOT EXISTS applications (
  id                TEXT PRIMARY KEY,
  job_id            TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  candidate_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status            TEXT NOT NULL DEFAULT 'submitted',
  cover_letter      TEXT NOT NULL DEFAULT '',
  match_score       INTEGER,
  match_summary     TEXT NOT NULL DEFAULT '',
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  UNIQUE (job_id, candidate_user_id)
);
CREATE INDEX IF NOT EXISTS applications_candidate_idx ON applications(candidate_user_id);
CREATE INDEX IF NOT EXISTS applications_job_idx ON applications(job_id);

CREATE TABLE IF NOT EXISTS application_events (
  id             TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  from_status    TEXT,
  to_status      TEXT NOT NULL,
  actor_user_id  TEXT NOT NULL,
  note           TEXT NOT NULL DEFAULT '',
  created_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS application_events_app_idx ON application_events(application_id);

CREATE TABLE IF NOT EXISTS saved_jobs (
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id     TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, job_id)
);

CREATE TABLE IF NOT EXISTS interview_sessions (
  id               TEXT PRIMARY KEY,
  application_id   TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  job_id           TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  candidate_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_given    INTEGER NOT NULL DEFAULT 0,
  status           TEXT NOT NULL DEFAULT 'in_progress',
  current_question INTEGER NOT NULL DEFAULT 0,
  started_at       TEXT NOT NULL,
  completed_at     TEXT
);
CREATE INDEX IF NOT EXISTS interview_sessions_app_idx ON interview_sessions(application_id);

CREATE TABLE IF NOT EXISTS interview_questions (
  id          TEXT PRIMARY KEY,
  session_id  TEXT NOT NULL REFERENCES interview_sessions(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL,
  question    TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT 'general'
);
CREATE INDEX IF NOT EXISTS interview_questions_session_idx ON interview_questions(session_id);

CREATE TABLE IF NOT EXISTS interview_answers (
  id          TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES interview_questions(id) ON DELETE CASCADE,
  answer      TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  UNIQUE (question_id)
);

CREATE TABLE IF NOT EXISTS interview_reports (
  id                TEXT PRIMARY KEY,
  session_id        TEXT NOT NULL REFERENCES interview_sessions(id) ON DELETE CASCADE,
  summary           TEXT NOT NULL,
  strengths         TEXT NOT NULL DEFAULT '[]',
  gaps              TEXT NOT NULL DEFAULT '[]',
  recommendation    TEXT NOT NULL DEFAULT 'review',
  evidence_coverage INTEGER NOT NULL DEFAULT 0,
  generated_by      TEXT NOT NULL DEFAULT 'rule-based',
  advisory          INTEGER NOT NULL DEFAULT 1,
  created_at        TEXT NOT NULL,
  UNIQUE (session_id)
);

CREATE TABLE IF NOT EXISTS career_tasks (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill       TEXT NOT NULL,
  target_role TEXT NOT NULL,
  activity    TEXT NOT NULL,
  rationale   TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'suggested',
  evidence    TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS career_tasks_user_idx ON career_tasks(user_id);

CREATE TABLE IF NOT EXISTS notifications (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  link       TEXT NOT NULL DEFAULT '',
  read_at    TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id, created_at);

CREATE TABLE IF NOT EXISTS conversations (
  id               TEXT PRIMARY KEY,
  job_id           TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  application_id   TEXT REFERENCES applications(id) ON DELETE SET NULL,
  candidate_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  employer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  UNIQUE (candidate_user_id, employer_user_id, job_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id              TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_user_id  TEXT NOT NULL,
  body            TEXT NOT NULL,
  read_at         TEXT,
  created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_conversation_idx ON messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS job_reports (
  id              TEXT PRIMARY KEY,
  job_id          TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  reporter_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason          TEXT NOT NULL,
  details         TEXT NOT NULL DEFAULT '',
  status          TEXT NOT NULL DEFAULT 'open',
  created_at      TEXT NOT NULL
);
`;
