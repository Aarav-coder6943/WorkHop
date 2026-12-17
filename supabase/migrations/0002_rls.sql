-- WorkHop — Row Level Security policies
--
-- These policies mirror the server-side authorization checks in
-- `src/lib/authorization.ts` and the route handlers. They are the database
-- backstop: even if an API bug leaked a query, Postgres would refuse to return
-- or mutate rows the caller does not own.
--
-- Design rules:
--   * A candidate only ever reads/writes their own profile, applications,
--     saved jobs, interviews, career tasks, notifications and messages.
--   * An employer only sees applications to their own company's vacancies and
--     the candidate profiles attached to those applications.
--   * Published jobs are public (map/list view). Draft/paused/closed jobs are
--     visible only to the owning employer.
--   * Candidate exact coordinates are never exposed — profiles only carry
--     city-level data, and RLS never returns rows a caller cannot already see
--     through the API.

-- Enable RLS on every table (deny by default).
alter table public.users                enable row level security;
alter table public.sessions             enable row level security;
alter table public.password_resets      enable row level security;
alter table public.candidate_profiles   enable row level security;
alter table public.companies            enable row level security;
alter table public.employer_profiles    enable row level security;
alter table public.jobs                 enable row level security;
alter table public.applications         enable row level security;
alter table public.application_events   enable row level security;
alter table public.saved_jobs           enable row level security;
alter table public.interview_sessions   enable row level security;
alter table public.interview_questions  enable row level security;
alter table public.interview_answers    enable row level security;
alter table public.interview_reports    enable row level security;
alter table public.career_tasks         enable row level security;
alter table public.notifications        enable row level security;
alter table public.conversations        enable row level security;
alter table public.messages             enable row level security;
alter table public.job_reports          enable row level security;

-- ---------------------------------------------------------------------------
-- Helper: the caller's WorkHop role.
-- ---------------------------------------------------------------------------
create or replace function public.current_role()
returns user_role
language sql
security definer
stable
as $$
  select role from public.users where id = auth.uid()
$$;

create or replace function public.current_company_id()
returns uuid
language sql
security definer
stable
as $$
  select id from public.companies where owner_user_id = auth.uid()
$$;

-- ---------------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------------
drop policy if exists users_self_read   on public.users;
drop policy if exists users_self_write  on public.users;
drop policy if exists users_self_update on public.users;
create policy users_self_read   on public.users for select using (id = auth.uid());
create policy users_self_write  on public.users for insert with check (id = auth.uid());
create policy users_self_update on public.users for update using (id = auth.uid());

-- ---------------------------------------------------------------------------
-- sessions / password_resets — service-role only (no client policies).
-- These are managed by the API with the service-role key. No anon policies
-- means the anon key can never read another user's session token.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- candidate_profiles
-- ---------------------------------------------------------------------------
drop policy if exists candidate_profile_self_read   on public.candidate_profiles;
drop policy if exists candidate_profile_self_write  on public.candidate_profiles;
drop policy if exists candidate_profile_employer_read on public.candidate_profiles;

-- The owner always sees their own profile.
create policy candidate_profile_self_read on public.candidate_profiles
  for select using (user_id = auth.uid());

-- An employer may read a candidate profile only when that candidate has an
-- application to one of the employer's vacancies. This is the key "candidates
-- are only visible to relevant employers" rule.
create policy candidate_profile_employer_read on public.candidate_profiles
  for select using (
    public.current_role() = 'employer'
    and exists (
      select 1
      from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.candidate_user_id = candidate_profiles.user_id
        and j.company_id = public.current_company_id()
    )
    and profile_visibility <> 'hidden'
  );

create policy candidate_profile_self_write on public.candidate_profiles
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- companies
-- ---------------------------------------------------------------------------
drop policy if exists companies_read   on public.companies;
drop policy if exists companies_write  on public.companies;
drop policy if exists companies_update on public.companies;

-- Anyone can read a company that has at least one published vacancy (shown on
-- job cards). The owner can always read their own.
create policy companies_read on public.companies
  for select using (
    owner_user_id = auth.uid()
    or exists (
      select 1 from public.jobs j
      where j.company_id = companies.id and j.status = 'published'
    )
  );

create policy companies_write on public.companies
  for insert with check (owner_user_id = auth.uid());

create policy companies_update on public.companies
  for update using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- employer_profiles
-- ---------------------------------------------------------------------------
drop policy if exists employer_profile_self on public.employer_profiles;
create policy employer_profile_self on public.employer_profiles
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- jobs
-- ---------------------------------------------------------------------------
drop policy if exists jobs_read   on public.jobs;
drop policy if exists jobs_write  on public.jobs;
drop policy if exists jobs_update on public.jobs;
drop policy if exists jobs_delete on public.jobs;

-- Published jobs are public. Draft/paused/closed jobs are visible only to the
-- owning employer (for editing / management).
create policy jobs_read on public.jobs
  for select using (
    status = 'published'
    or created_by = auth.uid()
  );

create policy jobs_write on public.jobs
  for insert with check (
    public.current_role() = 'employer'
    and created_by = auth.uid()
    and company_id = public.current_company_id()
  );

create policy jobs_update on public.jobs
  for update using (company_id = public.current_company_id())
  with check (company_id = public.current_company_id());

create policy jobs_delete on public.jobs
  for delete using (company_id = public.current_company_id());

-- ---------------------------------------------------------------------------
-- applications
-- ---------------------------------------------------------------------------
drop policy if exists applications_read   on public.applications;
drop policy if exists applications_insert on public.applications;
drop policy if exists applications_update on public.applications;

-- The candidate sees their own; the employer sees applications to their jobs.
create policy applications_read on public.applications
  for select using (
    candidate_user_id = auth.uid()
    or exists (
      select 1 from public.jobs j
      where j.id = applications.job_id
        and j.company_id = public.current_company_id()
    )
  );

create policy applications_insert on public.applications
  for insert with check (
    public.current_role() = 'candidate'
    and candidate_user_id = auth.uid()
  );

-- Both parties may update, but the route layer restricts which statuses each
-- role may set (candidate: only withdraw; employer: 6 forward statuses).
create policy applications_update on public.applications
  for update using (
    candidate_user_id = auth.uid()
    or exists (
      select 1 from public.jobs j
      where j.id = applications.job_id
        and j.company_id = public.current_company_id()
    )
  );

-- ---------------------------------------------------------------------------
-- application_events (audit trail)
-- ---------------------------------------------------------------------------
drop policy if exists application_events_read on public.application_events;
drop policy if exists application_events_insert on public.application_events;

create policy application_events_read on public.application_events
  for select using (
    exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = application_events.application_id
        and (
          a.candidate_user_id = auth.uid()
          or j.company_id = public.current_company_id()
        )
    )
  );

create policy application_events_insert on public.application_events
  for insert with check (
    exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = application_events.application_id
        and (
          a.candidate_user_id = auth.uid()
          or j.company_id = public.current_company_id()
        )
    )
  );

-- ---------------------------------------------------------------------------
-- saved_jobs — strictly private to the owner.
-- ---------------------------------------------------------------------------
drop policy if exists saved_jobs_all on public.saved_jobs;
create policy saved_jobs_all on public.saved_jobs
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- interview_sessions / questions / answers / reports
--
-- Visible to the candidate who took the interview and the employer whose
-- vacancy it belongs to. Consent is mandatory before a session is created.
-- ---------------------------------------------------------------------------
drop policy if exists interview_sessions_read on public.interview_sessions;
drop policy if exists interview_sessions_insert on public.interview_sessions;
drop policy if exists interview_sessions_update on public.interview_sessions;

create policy interview_sessions_read on public.interview_sessions
  for select using (
    candidate_user_id = auth.uid()
    or exists (
      select 1 from public.jobs j
      where j.id = interview_sessions.job_id
        and j.company_id = public.current_company_id()
    )
  );

create policy interview_sessions_insert on public.interview_sessions
  for insert with check (
    public.current_role() = 'candidate'
    and candidate_user_id = auth.uid()
    and consent_given = true
  );

create policy interview_sessions_update on public.interview_sessions
  for update using (
    candidate_user_id = auth.uid()
    or exists (
      select 1 from public.jobs j
      where j.id = interview_sessions.job_id
        and j.company_id = public.current_company_id()
    )
  );

drop policy if exists interview_questions_read on public.interview_questions;
drop policy if exists interview_questions_insert on public.interview_questions;
create policy interview_questions_read on public.interview_questions
  for select using (
    exists (
      select 1 from public.interview_sessions s
      where s.id = interview_questions.session_id
        and (
          s.candidate_user_id = auth.uid()
          or exists (
            select 1 from public.jobs j
            where j.id = s.job_id and j.company_id = public.current_company_id()
          )
        )
    )
  );
create policy interview_questions_insert on public.interview_questions
  for insert with check (
    exists (
      select 1 from public.interview_sessions s
      where s.id = interview_questions.session_id
        and s.candidate_user_id = auth.uid()
    )
  );

drop policy if exists interview_answers_read on public.interview_answers;
drop policy if exists interview_answers_write on public.interview_answers;
create policy interview_answers_read on public.interview_answers
  for select using (
    exists (
      select 1
      from public.interview_questions q
      join public.interview_sessions s on s.id = q.session_id
      where q.id = interview_answers.question_id
        and (
          s.candidate_user_id = auth.uid()
          or exists (
            select 1 from public.jobs j
            where j.id = s.job_id and j.company_id = public.current_company_id()
          )
        )
    )
  );
create policy interview_answers_write on public.interview_answers
  for all using (
    exists (
      select 1
      from public.interview_questions q
      join public.interview_sessions s on s.id = q.session_id
      where q.id = interview_answers.question_id
        and s.candidate_user_id = auth.uid()
    )
  );

drop policy if exists interview_reports_read on public.interview_reports;
drop policy if exists interview_reports_insert on public.interview_reports;
create policy interview_reports_read on public.interview_reports
  for select using (
    exists (
      select 1 from public.interview_sessions s
      where s.id = interview_reports.session_id
        and (
          s.candidate_user_id = auth.uid()
          or exists (
            select 1 from public.jobs j
            where j.id = s.job_id and j.company_id = public.current_company_id()
          )
        )
    )
  );
create policy interview_reports_insert on public.interview_reports
  for insert with check (
    exists (
      select 1 from public.interview_sessions s
      where s.id = interview_reports.session_id
        and s.candidate_user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- career_tasks — private to the owner; never shared with employers.
-- ---------------------------------------------------------------------------
drop policy if exists career_tasks_all on public.career_tasks;
create policy career_tasks_all on public.career_tasks
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- notifications — private to the owner.
-- ---------------------------------------------------------------------------
drop policy if exists notifications_all on public.notifications;
create policy notifications_all on public.notifications
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- conversations / messages — participants only.
-- ---------------------------------------------------------------------------
drop policy if exists conversations_read on public.conversations;
drop policy if exists conversations_insert on public.conversations;
create policy conversations_read on public.conversations
  for select using (
    candidate_user_id = auth.uid() or employer_user_id = auth.uid()
  );
create policy conversations_insert on public.conversations
  for insert with check (
    candidate_user_id = auth.uid() or employer_user_id = auth.uid()
  );

drop policy if exists messages_read on public.messages;
drop policy if exists messages_insert on public.messages;
create policy messages_read on public.messages
  for select using (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.candidate_user_id = auth.uid() or c.employer_user_id = auth.uid())
    )
  );
create policy messages_insert on public.messages
  for insert with check (
    sender_user_id = auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.candidate_user_id = auth.uid() or c.employer_user_id = auth.uid())
    )
  );

-- ---------------------------------------------------------------------------
-- job_reports — a signed-in user may file one; only the owning party reads it.
-- ---------------------------------------------------------------------------
drop policy if exists job_reports_insert on public.job_reports;
drop policy if exists job_reports_read on public.job_reports;
create policy job_reports_insert on public.job_reports
  for insert with check (reporter_user_id = auth.uid());
create policy job_reports_read on public.job_reports
  for select using (reporter_user_id = auth.uid());
