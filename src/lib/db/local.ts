import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { DatabaseSync } from "node:sqlite";

import { SQLITE_SCHEMA } from "@/lib/db/schema";
import type {
  JobQuery,
  NewJob,
  NewUser,
  WorkHopStore,
} from "@/lib/db/store";
import type {
  Application,
  ApplicationEvent,
  ApplicationStatus,
  ApplicationWithCandidate,
  ApplicationWithJob,
  CareerTask,
  CandidateProfile,
  Company,
  Conversation,
  EmployerProfile,
  InterviewAnswer,
  InterviewQuestion,
  InterviewReport,
  InterviewSession,
  Job,
  JobListItem,
  JobReport,
  Message,
  Notification,
  Session,
  User,
} from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */

function now(): string {
  return new Date().toISOString();
}

function uuid(): string {
  return randomUUID();
}

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string" || value === "") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function bool(value: unknown): boolean {
  return value === 1 || value === true;
}

function nullableNumber(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/** Spread a patch while ignoring `undefined` values (so SQL never sees them). */
function merge<T extends object>(current: T, patch: Partial<T>): T {
  const out = { ...current };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) (out as Record<string, unknown>)[key] = value;
  }
  return out;
}

/** Load the Node built-in SQLite module without triggering bundler resolution. */
function loadSqlite(): typeof import("node:sqlite") {
  const mod = process.getBuiltinModule?.("node:sqlite");
  if (!mod) {
    throw new Error(
      "node:sqlite is unavailable. WorkHop requires Node.js 22.5+ (this runtime is " +
        `${process.version}).`,
    );
  }
  return mod as typeof import("node:sqlite");
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  role: string;
  email_verified: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface JobRow {
  id: string;
  company_id: string;
  created_by: string;
  title: string;
  profession: string;
  description: string;
  responsibilities: string;
  requirements: string;
  skills: string;
  experience_level: string;
  min_experience_years: number;
  employment_type: string;
  work_mode: string;
  city: string;
  region: string;
  country: string;
  lat: number;
  lng: number;
  salary_min: number | null;
  salary_max: number | null;
  currency: string;
  salary_period: string;
  openings: number;
  status: string;
  interview_enabled: number;
  application_deadline: string | null;
  published_at: string | null;
  is_sample: number;
  created_at: string;
  updated_at: string;
}

export class LocalStore implements WorkHopStore {
  readonly mode = "local" as const;
  private db: DatabaseSync;
  private readonly statements = new Map<string, ReturnType<DatabaseSync["prepare"]>>();

  constructor(filename: string) {
    const { DatabaseSync: Db } = loadSqlite();
    const full = resolve(filename);
    if (!existsSync(dirname(full))) mkdirSync(dirname(full), { recursive: true });
    this.db = new Db(full);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.db.exec(SQLITE_SCHEMA);
  }

  private prep(sql: string) {
    let stmt = this.statements.get(sql);
    if (!stmt) {
      stmt = this.db.prepare(sql);
      this.statements.set(sql, stmt);
    }
    return stmt;
  }

  private get<T>(sql: string, ...params: any[]): T | undefined {
    return this.prep(sql).get(...params) as T | undefined;
  }

  private all<T>(sql: string, ...params: any[]): T[] {
    return this.prep(sql).all(...params) as T[];
  }

  private run(sql: string, ...params: any[]): void {
    this.prep(sql).run(...params);
  }

  // ------------------------------------------------------------------ users
  createUser(input: NewUser): User {
    const id = uuid();
    const ts = now();
    this.run(
      `INSERT INTO users (id, email, password_hash, role, email_verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`,
      id,
      input.email.toLowerCase(),
      input.passwordHash,
      input.role,
      ts,
      ts,
    );
    return {
      id,
      email: input.email.toLowerCase(),
      role: input.role,
      createdAt: ts,
      emailVerified: false,
    };
  }

  getUserByEmail(email: string): { user: User; passwordHash: string } | null {
    const row = this.get<UserRow>(
      `SELECT * FROM users WHERE email = ? AND deleted_at IS NULL`,
      email.toLowerCase(),
    );
    if (!row) return null;
    return { user: mapUser(row), passwordHash: row.password_hash };
  }

  getUserById(id: string): User | null {
    const row = this.get<UserRow>(
      `SELECT * FROM users WHERE id = ? AND deleted_at IS NULL`,
      id,
    );
    return row ? mapUser(row) : null;
  }

  updateUserPassword(id: string, passwordHash: string): void {
    this.run(
      `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`,
      passwordHash,
      now(),
      id,
    );
  }

  deleteUser(id: string): void {
    // Foreign keys cascade to profiles, applications, messages, notifications.
    this.run(`DELETE FROM users WHERE id = ?`, id);
    this.run(`DELETE FROM sessions WHERE user_id = ?`, id);
    this.run(`DELETE FROM password_resets WHERE user_id = ?`, id);
  }

  // --------------------------------------------------------------- sessions
  createSession(token: string, userId: string, expiresAt: string): void {
    this.run(
      `INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)`,
      token,
      userId,
      expiresAt,
      now(),
    );
  }

  getSession(token: string): Session | null {
    const row = this.get<{ token: string; user_id: string; expires_at: string }>(
      `SELECT token, user_id, expires_at FROM sessions WHERE token = ?`,
      token,
    );
    if (!row) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) {
      this.deleteSession(token);
      return null;
    }
    return { token: row.token, userId: row.user_id, expiresAt: row.expires_at };
  }

  deleteSession(token: string): void {
    this.run(`DELETE FROM sessions WHERE token = ?`, token);
  }

  deleteSessionsForUser(userId: string): void {
    this.run(`DELETE FROM sessions WHERE user_id = ?`, userId);
  }

  createPasswordReset(token: string, userId: string, expiresAt: string): void {
    this.run(
      `INSERT INTO password_resets (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)`,
      token,
      userId,
      expiresAt,
      now(),
    );
  }

  getPasswordReset(token: string): { userId: string } | null {
    const row = this.get<{ user_id: string; expires_at: string }>(
      `SELECT user_id, expires_at FROM password_resets WHERE token = ?`,
      token,
    );
    if (!row) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) {
      this.deletePasswordReset(token);
      return null;
    }
    return { userId: row.user_id };
  }

  deletePasswordReset(token: string): void {
    this.run(`DELETE FROM password_resets WHERE token = ?`, token);
  }

  // ------------------------------------------------------ candidate profile
  getCandidateProfile(userId: string): CandidateProfile | null {
    const row = this.get<any>(`SELECT * FROM candidate_profiles WHERE user_id = ?`, userId);
    return row ? mapCandidateProfile(row) : null;
  }

  ensureCandidateProfile(userId: string, fullName: string): CandidateProfile {
    const existing = this.getCandidateProfile(userId);
    if (existing) return existing;
    const ts = now();
    this.run(
      `INSERT INTO candidate_profiles (user_id, full_name, updated_at) VALUES (?, ?, ?)`,
      userId,
      fullName,
      ts,
    );
    return this.getCandidateProfile(userId)!;
  }

  upsertCandidateProfile(
    userId: string,
    patch: Partial<CandidateProfile>,
  ): CandidateProfile {
    const current = this.ensureCandidateProfile(userId, patch.fullName ?? "");
    const next: CandidateProfile = merge(current, {
      ...patch,
      userId,
      updatedAt: now(),
    });
    this.run(
      `UPDATE candidate_profiles SET
         full_name = ?, profession = ?, experience_level = ?, years_experience = ?,
         current_city = ?, current_lat = ?, current_lng = ?,
         preferred_location = ?, preferred_lat = ?, preferred_lng = ?,
         headline = ?, bio = ?, skills = ?, qualifications = ?,
         employment_types = ?, work_modes = ?, min_salary = ?, availability = ?,
         resume_url = ?, portfolio_url = ?, profile_visibility = ?,
         ai_interview_consent = ?, onboarding_complete = ?, updated_at = ?
       WHERE user_id = ?`,
      next.fullName,
      next.profession,
      next.experienceLevel,
      next.yearsExperience,
      next.currentCity,
      next.currentGeo?.lat ?? null,
      next.currentGeo?.lng ?? null,
      next.preferredLocation,
      next.preferredGeo?.lat ?? null,
      next.preferredGeo?.lng ?? null,
      next.headline,
      next.bio,
      JSON.stringify(next.skills),
      JSON.stringify(next.qualifications),
      JSON.stringify(next.employmentTypes),
      JSON.stringify(next.workModes),
      next.minSalary,
      next.availability,
      next.resumeUrl,
      next.portfolioUrl,
      next.profileVisibility,
      next.aiInterviewConsent ? 1 : 0,
      next.onboardingComplete ? 1 : 0,
      next.updatedAt,
      userId,
    );
    return next;
  }

  // ----------------------------------------------------- companies/employer
  createCompany(input: {
    ownerUserId: string;
    name: string;
    legalName: string;
    description: string;
    website: string;
    industry: string;
    size: string;
    city: string;
    country: string;
    lat: number | null;
    lng: number | null;
    isSample?: boolean;
  }): Company {
    const id = uuid();
    const ts = now();
    this.run(
      `INSERT INTO companies (id, owner_user_id, name, legal_name, description, website,
        industry, size, city, country, lat, lng, verification_status, is_sample, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unverified', ?, ?, ?)`,
      id,
      input.ownerUserId,
      input.name,
      input.legalName,
      input.description,
      input.website,
      input.industry,
      input.size,
      input.city,
      input.country,
      input.lat,
      input.lng,
      input.isSample ? 1 : 0,
      ts,
      ts,
    );
    return this.getCompany(id)!;
  }

  getCompany(id: string): Company | null {
    const row = this.get<any>(`SELECT * FROM companies WHERE id = ?`, id);
    return row ? mapCompany(row) : null;
  }

  getCompanyByOwner(ownerUserId: string): Company | null {
    const row = this.get<any>(
      `SELECT * FROM companies WHERE owner_user_id = ? ORDER BY created_at LIMIT 1`,
      ownerUserId,
    );
    return row ? mapCompany(row) : null;
  }

  listCompaniesByOwner(ownerUserId: string): Company[] {
    return this.all<any>(
      `SELECT * FROM companies WHERE owner_user_id = ? ORDER BY created_at`,
      ownerUserId,
    ).map(mapCompany);
  }

  updateCompany(id: string, patch: Partial<Company>): Company {
    const current = this.getCompany(id);
    if (!current) throw new Error(`Company not found: ${id}`);
    const next = merge(current, { ...patch, id, updatedAt: now() });
    this.run(
      `UPDATE companies SET name = ?, legal_name = ?, description = ?, website = ?,
         industry = ?, size = ?, city = ?, country = ?, lat = ?, lng = ?,
         verification_status = ?, updated_at = ? WHERE id = ?`,
      next.name,
      next.legalName,
      next.description,
      next.website,
      next.industry,
      next.size,
      next.city,
      next.country,
      next.geo?.lat ?? null,
      next.geo?.lng ?? null,
      next.verificationStatus,
      next.updatedAt,
      id,
    );
    return next;
  }

  getEmployerProfile(userId: string): EmployerProfile | null {
    const row = this.get<any>(`SELECT * FROM employer_profiles WHERE user_id = ?`, userId);
    return row
      ? {
          userId: row.user_id,
          fullName: row.full_name,
          jobTitle: row.job_title,
          companyId: row.company_id,
          updatedAt: row.updated_at,
        }
      : null;
  }

  upsertEmployerProfile(
    userId: string,
    patch: Partial<EmployerProfile>,
  ): EmployerProfile {
    const current = this.getEmployerProfile(userId) ?? {
      userId,
      fullName: "",
      jobTitle: "",
      companyId: patch.companyId ?? null as unknown as string,
      updatedAt: now(),
    };
    const next = merge(current, { ...patch, userId, updatedAt: now() });
    this.run(
      `INSERT INTO employer_profiles (user_id, full_name, job_title, company_id, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         full_name = excluded.full_name, job_title = excluded.job_title,
         company_id = excluded.company_id, updated_at = excluded.updated_at`,
      userId,
      next.fullName,
      next.jobTitle,
      next.companyId,
      next.updatedAt,
    );
    return next;
  }

  // -------------------------------------------------------------------- jobs
  createJob(input: NewJob): Job {
    const id = uuid();
    const ts = now();
    this.run(
      `INSERT INTO jobs (id, company_id, created_by, title, profession, description,
        responsibilities, requirements, skills, experience_level, min_experience_years,
        employment_type, work_mode, city, region, country, lat, lng, salary_min, salary_max,
        currency, salary_period, openings, status, interview_enabled, application_deadline,
        published_at, is_sample, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.companyId,
      input.createdBy,
      input.title,
      input.profession,
      input.description,
      JSON.stringify(input.responsibilities),
      JSON.stringify(input.requirements),
      JSON.stringify(input.skills),
      input.experienceLevel,
      input.minExperienceYears,
      input.employmentType,
      input.workMode,
      input.city,
      input.region,
      input.country,
      input.lat,
      input.lng,
      input.salaryMin,
      input.salaryMax,
      input.currency,
      input.salaryPeriod,
      input.openings,
      input.status,
      input.interviewEnabled ? 1 : 0,
      input.applicationDeadline,
      input.status === "published" ? ts : null,
      input.isSample ? 1 : 0,
      ts,
      ts,
    );
    return this.getJob(id)!;
  }

  getJob(id: string): Job | null {
    const row = this.get<JobRow>(`SELECT * FROM jobs WHERE id = ?`, id);
    return row ? mapJob(row) : null;
  }

  getJobWithCompany(id: string): (Job & { company: Company | null }) | null {
    const row = this.get<JobRow & { company_row?: string }>(
      `SELECT * FROM jobs WHERE id = ?`,
      id,
    );
    if (!row) return null;
    return { ...mapJob(row), company: this.getCompany(row.company_id) };
  }

  updateJob(id: string, patch: Partial<Job>): Job {
    const current = this.getJob(id);
    if (!current) throw new Error(`Job not found: ${id}`);
    const next: Job = merge(current, { ...patch, id, updatedAt: now() });
    if (next.status === "published" && !next.publishedAt) next.publishedAt = now();
    this.run(
      `UPDATE jobs SET title = ?, profession = ?, description = ?, responsibilities = ?,
         requirements = ?, skills = ?, experience_level = ?, min_experience_years = ?,
         employment_type = ?, work_mode = ?, city = ?, region = ?, country = ?, lat = ?, lng = ?,
         salary_min = ?, salary_max = ?, currency = ?, salary_period = ?, openings = ?,
         status = ?, interview_enabled = ?, application_deadline = ?, published_at = ?,
         updated_at = ? WHERE id = ?`,
      next.title,
      next.profession,
      next.description,
      JSON.stringify(next.responsibilities),
      JSON.stringify(next.requirements),
      JSON.stringify(next.skills),
      next.experienceLevel,
      next.minExperienceYears,
      next.employmentType,
      next.workMode,
      next.city,
      next.region,
      next.country,
      next.geo.lat,
      next.geo.lng,
      next.salaryMin,
      next.salaryMax,
      next.currency,
      next.salaryPeriod,
      next.openings,
      next.status,
      next.interviewEnabled ? 1 : 0,
      next.applicationDeadline,
      next.publishedAt,
      next.updatedAt,
      id,
    );
    return next;
  }

  listJobs(query: JobQuery): JobListItem[] {
    const where: string[] = [];
    const params: any[] = [];

    const status = query.status ?? "published";
    if (status === "open") {
      where.push(`j.status = 'published'`);
    } else if (status === "all") {
      where.push(`j.status != 'closed'`);
    } else {
      where.push(`j.status = ?`);
      params.push(status);
    }

    if (query.professions?.length) {
      where.push(`j.profession IN (${query.professions.map(() => "?").join(",")})`);
      params.push(...query.professions);
    }
    if (query.employmentTypes?.length) {
      where.push(`j.employment_type IN (${query.employmentTypes.map(() => "?").join(",")})`);
      params.push(...query.employmentTypes);
    }
    if (query.workModes?.length) {
      where.push(`j.work_mode IN (${query.workModes.map(() => "?").join(",")})`);
      params.push(...query.workModes);
    }
    if (query.experienceLevels?.length) {
      where.push(`j.experience_level IN (${query.experienceLevels.map(() => "?").join(",")})`);
      params.push(...query.experienceLevels);
    }
    if (query.maxRequiredYears != null) {
      where.push(`j.min_experience_years <= ?`);
      params.push(query.maxRequiredYears);
    }
    if (query.city) {
      where.push(`j.city = ?`);
      params.push(query.city);
    }
    if (query.companyId) {
      where.push(`j.company_id = ?`);
      params.push(query.companyId);
    }
    if (query.excludeIds?.length) {
      where.push(`j.id NOT IN (${query.excludeIds.map(() => "?").join(",")})`);
      params.push(...query.excludeIds);
    }
    if (query.query) {
      const like = `%${query.query.toLowerCase()}%`;
      where.push(
        `(LOWER(j.title) LIKE ? OR LOWER(j.description) LIKE ? OR LOWER(j.skills) LIKE ?
          OR LOWER(c.name) LIKE ? OR LOWER(j.city) LIKE ?)`,
      );
      params.push(like, like, like, like, like);
    }

    const limit = query.limit && query.limit > 0 ? Math.min(query.limit, 1000) : 500;
    const rows = this.all<JobRow & { company_name: string; company_sample: number }>(
      `SELECT j.*, c.name AS company_name, c.is_sample AS company_sample
         FROM jobs j JOIN companies c ON c.id = j.company_id
        WHERE ${where.join(" AND ")}
        ORDER BY j.published_at DESC, j.created_at DESC
        LIMIT ${limit}`,
      ...params,
    );

    const annualFactor = (period: string) => (period === "month" ? 12 : 1);
    return rows
      .map((row) => {
        const job = mapJob(row);
        const item: JobListItem = {
          ...job,
          companyName: row.company_name,
          companySample: bool(row.company_sample),
        };
        return item;
      })
      .filter((job) => {
        if (query.salaryMin != null && job.salaryMax != null) {
          const maxAnnual = job.salaryMax * annualFactor(job.salaryPeriod);
          if (maxAnnual < query.salaryMin) return false;
        }
        if (query.salaryMax != null && job.salaryMin != null) {
          const minAnnual = job.salaryMin * annualFactor(job.salaryPeriod);
          if (minAnnual > query.salaryMax) return false;
        }
        return true;
      });
  }

  listCompanyJobs(companyId: string): JobListItem[] {
    return this.listJobs({ companyId, status: "all", limit: 1000 });
  }

  countPublishedJobs(): number {
    const row = this.get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM jobs WHERE status = 'published'`,
    );
    return row?.n ?? 0;
  }

  // ------------------------------------------------------------ applications
  createApplication(input: {
    jobId: string;
    candidateUserId: string;
    coverLetter: string;
    matchScore: number | null;
    matchSummary: string;
  }): Application {
    const id = uuid();
    const ts = now();
    this.run(
      `INSERT INTO applications (id, job_id, candidate_user_id, status, cover_letter,
        match_score, match_summary, created_at, updated_at)
       VALUES (?, ?, ?, 'submitted', ?, ?, ?, ?, ?)`,
      id,
      input.jobId,
      input.candidateUserId,
      input.coverLetter,
      input.matchScore,
      input.matchSummary,
      ts,
      ts,
    );
    this.addApplicationEvent({
      applicationId: id,
      fromStatus: null,
      toStatus: "submitted",
      actorUserId: input.candidateUserId,
      note: "Application submitted",
    });
    return this.getApplication(id)!;
  }

  getApplication(id: string): Application | null {
    const row = this.get<any>(`SELECT * FROM applications WHERE id = ?`, id);
    return row ? mapApplication(row) : null;
  }

  getApplicationWithJob(id: string): ApplicationWithJob | null {
    const app = this.getApplication(id);
    if (!app) return null;
    return { ...app, job: this.getJobWithCompany(app.jobId) };
  }

  findApplication(jobId: string, candidateUserId: string): Application | null {
    const row = this.get<any>(
      `SELECT * FROM applications WHERE job_id = ? AND candidate_user_id = ?`,
      jobId,
      candidateUserId,
    );
    return row ? mapApplication(row) : null;
  }

  listApplicationsForCandidate(userId: string): ApplicationWithJob[] {
    const rows = this.all<any>(
      `SELECT * FROM applications WHERE candidate_user_id = ?
        ORDER BY updated_at DESC`,
      userId,
    );
    return rows
      .map(mapApplication)
      .map((app) => ({ ...app, job: this.getJobWithCompany(app.jobId) }));
  }

  listApplicationsForJob(jobId: string): ApplicationWithCandidate[] {
    const rows = this.all<any>(
      `SELECT a.*, p.full_name, p.profession, p.experience_level, p.years_experience,
              p.skills, p.qualifications, p.headline, p.current_city, p.profile_visibility
         FROM applications a
         LEFT JOIN candidate_profiles p ON p.user_id = a.candidate_user_id
        WHERE a.job_id = ?
        ORDER BY a.created_at DESC`,
      jobId,
    );
    return rows.map((row) => {
      const app = mapApplication(row);
      const candidate =
        row.full_name == null
          ? null
          : {
              fullName: row.full_name || "Candidate",
              profession: row.profession ?? "",
              experienceLevel: row.experience_level ?? "entry",
              yearsExperience: row.years_experience ?? 0,
              skills: parseJson<string[]>(row.skills, []),
              qualifications: parseJson(row.qualifications, []),
              headline: row.headline ?? "",
              city: row.current_city ?? "",
              profileVisibility: row.profile_visibility ?? "employers",
            };
      return { ...app, candidate };
    });
  }

  updateApplication(id: string, patch: Partial<Application>): Application {
    const current = this.getApplication(id);
    if (!current) throw new Error(`Application not found: ${id}`);
    const next = merge(current, { ...patch, id, updatedAt: now() });
    this.run(
      `UPDATE applications SET status = ?, cover_letter = ?, match_score = ?,
         match_summary = ?, updated_at = ? WHERE id = ?`,
      next.status,
      next.coverLetter,
      next.matchScore,
      next.matchSummary,
      next.updatedAt,
      id,
    );
    return next;
  }

  addApplicationEvent(event: {
    applicationId: string;
    fromStatus: ApplicationStatus | null;
    toStatus: ApplicationStatus;
    actorUserId: string;
    note?: string;
  }): ApplicationEvent {
    const id = uuid();
    const ts = now();
    this.run(
      `INSERT INTO application_events (id, application_id, from_status, to_status,
        actor_user_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id,
      event.applicationId,
      event.fromStatus,
      event.toStatus,
      event.actorUserId,
      event.note ?? "",
      ts,
    );
    return {
      id,
      applicationId: event.applicationId,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      actorUserId: event.actorUserId,
      note: event.note ?? "",
      createdAt: ts,
    };
  }

  listApplicationEvents(applicationId: string): ApplicationEvent[] {
    return this.all<any>(
      `SELECT * FROM application_events WHERE application_id = ? ORDER BY created_at ASC`,
      applicationId,
    ).map((row) => ({
      id: row.id,
      applicationId: row.application_id,
      fromStatus: row.from_status,
      toStatus: row.to_status,
      actorUserId: row.actor_user_id,
      note: row.note,
      createdAt: row.created_at,
    }));
  }

  // ------------------------------------------------------------- saved jobs
  saveJob(userId: string, jobId: string): void {
    this.run(
      `INSERT INTO saved_jobs (user_id, job_id, created_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id, job_id) DO NOTHING`,
      userId,
      jobId,
      now(),
    );
  }

  unsaveJob(userId: string, jobId: string): void {
    this.run(`DELETE FROM saved_jobs WHERE user_id = ? AND job_id = ?`, userId, jobId);
  }

  isJobSaved(userId: string, jobId: string): boolean {
    const row = this.get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM saved_jobs WHERE user_id = ? AND job_id = ?`,
      userId,
      jobId,
    );
    return (row?.n ?? 0) > 0;
  }

  listSavedJobIds(userId: string): string[] {
    return this.all<{ job_id: string }>(
      `SELECT job_id FROM saved_jobs WHERE user_id = ? ORDER BY created_at DESC`,
      userId,
    ).map((r) => r.job_id);
  }

  // ------------------------------------------------------------- interviews
  createInterviewSession(input: {
    applicationId: string;
    jobId: string;
    candidateUserId: string;
    consentGiven: boolean;
  }): InterviewSession {
    const id = uuid();
    const ts = now();
    this.run(
      `INSERT INTO interview_sessions (id, application_id, job_id, candidate_user_id,
        consent_given, status, current_question, started_at)
       VALUES (?, ?, ?, ?, ?, 'in_progress', 0, ?)`,
      id,
      input.applicationId,
      input.jobId,
      input.candidateUserId,
      input.consentGiven ? 1 : 0,
      ts,
    );
    return this.getInterviewSession(id)!;
  }

  getInterviewSession(id: string): InterviewSession | null {
    const row = this.get<any>(`SELECT * FROM interview_sessions WHERE id = ?`, id);
    return row
      ? {
          id: row.id,
          applicationId: row.application_id,
          jobId: row.job_id,
          candidateUserId: row.candidate_user_id,
          consentGiven: bool(row.consent_given),
          status: row.status,
          currentQuestion: row.current_question,
          startedAt: row.started_at,
          completedAt: row.completed_at,
        }
      : null;
  }

  getInterviewSessionByApplication(applicationId: string): InterviewSession | null {
    const row = this.get<any>(
      `SELECT id FROM interview_sessions WHERE application_id = ? ORDER BY started_at DESC LIMIT 1`,
      applicationId,
    );
    return row ? this.getInterviewSession(row.id) : null;
  }

  updateInterviewSession(
    id: string,
    patch: Partial<InterviewSession>,
  ): InterviewSession {
    const current = this.getInterviewSession(id);
    if (!current) throw new Error(`Interview session not found: ${id}`);
    const next = merge(current, { ...patch, id });
    this.run(
      `UPDATE interview_sessions SET consent_given = ?, status = ?, current_question = ?,
         completed_at = ? WHERE id = ?`,
      next.consentGiven ? 1 : 0,
      next.status,
      next.currentQuestion,
      next.completedAt,
      id,
    );
    return next;
  }

  createInterviewQuestions(
    sessionId: string,
    questions: Array<{ question: string; category: string }>,
  ): InterviewQuestion[] {
    const existing = this.listInterviewQuestions(sessionId);
    if (existing.length > 0) return existing;
    return questions.map((q, index) => {
      const id = uuid();
      this.run(
        `INSERT INTO interview_questions (id, session_id, order_index, question, category)
         VALUES (?, ?, ?, ?, ?)`,
        id,
        sessionId,
        index,
        q.question,
        q.category,
      );
      return { id, sessionId, orderIndex: index, question: q.question, category: q.category };
    });
  }

  listInterviewQuestions(sessionId: string): InterviewQuestion[] {
    return this.all<any>(
      `SELECT * FROM interview_questions WHERE session_id = ? ORDER BY order_index ASC`,
      sessionId,
    ).map((row) => ({
      id: row.id,
      sessionId: row.session_id,
      orderIndex: row.order_index,
      question: row.question,
      category: row.category,
    }));
  }

  saveInterviewAnswer(questionId: string, answer: string): void {
    this.run(
      `INSERT INTO interview_answers (id, question_id, answer, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(question_id) DO UPDATE SET answer = excluded.answer`,
      uuid(),
      questionId,
      answer,
      now(),
    );
  }

  getInterviewAnswers(sessionId: string): InterviewAnswer[] {
    return this.all<any>(
      `SELECT a.* FROM interview_answers a
         JOIN interview_questions q ON q.id = a.question_id
        WHERE q.session_id = ? ORDER BY q.order_index ASC`,
      sessionId,
    ).map((row) => ({ id: row.id, questionId: row.question_id, answer: row.answer }));
  }

  saveInterviewReport(report: Omit<InterviewReport, "id" | "createdAt">): void {
    this.run(
      `INSERT INTO interview_reports (id, session_id, summary, strengths, gaps,
        recommendation, evidence_coverage, generated_by, advisory, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
       ON CONFLICT(session_id) DO UPDATE SET
         summary = excluded.summary, strengths = excluded.strengths, gaps = excluded.gaps,
         recommendation = excluded.recommendation, evidence_coverage = excluded.evidence_coverage,
         generated_by = excluded.generated_by, created_at = excluded.created_at`,
      uuid(),
      report.sessionId,
      report.summary,
      JSON.stringify(report.strengths),
      JSON.stringify(report.gaps),
      report.recommendation,
      report.evidenceCoverage,
      report.generatedBy,
      now(),
    );
  }

  getInterviewReport(sessionId: string): InterviewReport | null {
    const row = this.get<any>(
      `SELECT * FROM interview_reports WHERE session_id = ?`,
      sessionId,
    );
    if (!row) return null;
    return {
      id: row.id,
      sessionId: row.session_id,
      summary: row.summary,
      strengths: parseJson(row.strengths, []),
      gaps: parseJson(row.gaps, []),
      recommendation: row.recommendation,
      evidenceCoverage: row.evidence_coverage,
      generatedBy: row.generated_by,
      createdAt: row.created_at,
      advisory: true,
    };
  }

  // ------------------------------------------------------ career development
  listCareerTasks(userId: string): CareerTask[] {
    return this.all<any>(
      `SELECT * FROM career_tasks WHERE user_id = ? ORDER BY created_at DESC`,
      userId,
    ).map(mapCareerTask);
  }

  findCareerTask(userId: string, skill: string, targetRole: string): CareerTask | null {
    const row = this.get<any>(
      `SELECT * FROM career_tasks WHERE user_id = ? AND skill = ? AND target_role = ?`,
      userId,
      skill,
      targetRole,
    );
    return row ? mapCareerTask(row) : null;
  }

  createCareerTask(input: {
    userId: string;
    skill: string;
    targetRole: string;
    activity: string;
    rationale: string;
  }): CareerTask {
    const id = uuid();
    const ts = now();
    this.run(
      `INSERT INTO career_tasks (id, user_id, skill, target_role, activity, rationale,
        status, evidence, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'suggested', '', ?, ?)`,
      id,
      input.userId,
      input.skill,
      input.targetRole,
      input.activity,
      input.rationale,
      ts,
      ts,
    );
    return mapCareerTask(
      this.get<any>(`SELECT * FROM career_tasks WHERE id = ?`, id)!,
    );
  }

  updateCareerTask(id: string, patch: Partial<CareerTask>): CareerTask {
    const row = this.get<any>(`SELECT * FROM career_tasks WHERE id = ?`, id);
    if (!row) throw new Error(`Career task not found: ${id}`);
    const current = mapCareerTask(row);
    const next = merge(current, { ...patch, id, updatedAt: now() });
    this.run(
      `UPDATE career_tasks SET status = ?, evidence = ?, updated_at = ? WHERE id = ?`,
      next.status,
      next.evidence,
      next.updatedAt,
      id,
    );
    return next;
  }

  // ---------------------------------------------------------- notifications
  createNotification(input: {
    userId: string;
    type: string;
    title: string;
    body: string;
    link: string;
  }): Notification {
    const id = uuid();
    const ts = now();
    this.run(
      `INSERT INTO notifications (id, user_id, type, title, body, link, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.userId,
      input.type,
      input.title,
      input.body,
      input.link,
      ts,
    );
    return {
      id,
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      link: input.link,
      readAt: null,
      createdAt: ts,
    };
  }

  listNotifications(userId: string, limit = 50): Notification[] {
    return this.all<any>(
      `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
      userId,
      limit,
    ).map((row) => ({
      id: row.id,
      userId: row.user_id,
      type: row.type,
      title: row.title,
      body: row.body,
      link: row.link,
      readAt: row.read_at,
      createdAt: row.created_at,
    }));
  }

  markNotificationRead(id: string, userId: string): void {
    this.run(
      `UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL`,
      now(),
      id,
      userId,
    );
  }

  markAllNotificationsRead(userId: string): void {
    this.run(
      `UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL`,
      now(),
      userId,
    );
  }

  // ------------------------------------------------------------- messaging
  getOrCreateConversation(input: {
    jobId: string | null;
    applicationId: string | null;
    candidateUserId: string;
    employerUserId: string;
  }): Conversation {
    const existing = this.get<any>(
      input.jobId
        ? `SELECT * FROM conversations WHERE candidate_user_id = ? AND employer_user_id = ? AND job_id = ? LIMIT 1`
        : `SELECT * FROM conversations WHERE candidate_user_id = ? AND employer_user_id = ? AND job_id IS NULL LIMIT 1`,
      input.candidateUserId,
      input.employerUserId,
      ...(input.jobId ? [input.jobId] : []),
    );
    if (existing) return mapConversation(existing);
    const id = uuid();
    const ts = now();
    this.run(
      `INSERT INTO conversations (id, job_id, application_id, candidate_user_id,
        employer_user_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.jobId,
      input.applicationId,
      input.candidateUserId,
      input.employerUserId,
      ts,
      ts,
    );
    return mapConversation(
      this.get<any>(`SELECT * FROM conversations WHERE id = ?`, id)!,
    );
  }

  getConversation(id: string): Conversation | null {
    const row = this.get<any>(`SELECT * FROM conversations WHERE id = ?`, id);
    return row ? mapConversation(row) : null;
  }

  listConversations(userId: string): Array<
    Conversation & { otherName: string; lastMessage: string; lastAt: string; unread: number }
  > {
    const rows = this.all<any>(
      `SELECT * FROM conversations
        WHERE candidate_user_id = ? OR employer_user_id = ?
        ORDER BY updated_at DESC`,
      userId,
      userId,
    );
    return rows.map((row) => {
      const conv = mapConversation(row);
      const otherId =
        conv.candidateUserId === userId ? conv.employerUserId : conv.candidateUserId;
      const otherName = this.displayName(otherId);
      const last = this.get<any>(
        `SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1`,
        conv.id,
      );
      const unread = this.get<{ n: number }>(
        `SELECT COUNT(*) AS n FROM messages
          WHERE conversation_id = ? AND sender_user_id != ? AND read_at IS NULL`,
        conv.id,
        userId,
      );
      return {
        ...conv,
        otherName,
        lastMessage: last?.body ?? "",
        lastAt: last?.created_at ?? conv.createdAt,
        unread: unread?.n ?? 0,
      };
    });
  }

  private displayName(userId: string): string {
    const emp = this.getEmployerProfile(userId);
    if (emp?.fullName) return emp.fullName;
    const cand = this.getCandidateProfile(userId);
    if (cand?.fullName) return cand.fullName;
    const user = this.getUserById(userId);
    return user?.email ?? "WorkHop user";
  }

  addMessage(input: {
    conversationId: string;
    senderUserId: string;
    body: string;
  }): Message {
    const id = uuid();
    const ts = now();
    this.run(
      `INSERT INTO messages (id, conversation_id, sender_user_id, body, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      id,
      input.conversationId,
      input.senderUserId,
      input.body,
      ts,
    );
    this.run(`UPDATE conversations SET updated_at = ? WHERE id = ?`, ts, input.conversationId);
    return {
      id,
      conversationId: input.conversationId,
      senderUserId: input.senderUserId,
      body: input.body,
      readAt: null,
      createdAt: ts,
    };
  }

  listMessages(conversationId: string): Message[] {
    return this.all<any>(
      `SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC`,
      conversationId,
    ).map((row) => ({
      id: row.id,
      conversationId: row.conversation_id,
      senderUserId: row.sender_user_id,
      body: row.body,
      readAt: row.read_at,
      createdAt: row.created_at,
    }));
  }

  markConversationRead(conversationId: string, userId: string): void {
    this.run(
      `UPDATE messages SET read_at = ? WHERE conversation_id = ? AND sender_user_id != ?`,
      now(),
      conversationId,
      userId,
    );
  }

  // -------------------------------------------------------- trust & safety
  createJobReport(input: {
    jobId: string;
    reporterUserId: string;
    reason: string;
    details: string;
  }): JobReport {
    const id = uuid();
    const ts = now();
    this.run(
      `INSERT INTO job_reports (id, job_id, reporter_user_id, reason, details, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?)`,
      id,
      input.jobId,
      input.reporterUserId,
      input.reason,
      input.details,
      ts,
    );
    return {
      id,
      jobId: input.jobId,
      reporterUserId: input.reporterUserId,
      reason: input.reason,
      details: input.details,
      status: "open",
      createdAt: ts,
    };
  }
}

// ------------------------------------------------------------------ mappers
function mapUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    role: row.role as User["role"],
    createdAt: row.created_at,
    emailVerified: bool(row.email_verified),
  };
}

function mapCandidateProfile(row: any): CandidateProfile {
  return {
    userId: row.user_id,
    fullName: row.full_name ?? "",
    profession: row.profession ?? "",
    experienceLevel: row.experience_level ?? "entry",
    yearsExperience: row.years_experience ?? 0,
    currentCity: row.current_city ?? "",
    currentGeo:
      row.current_lat != null && row.current_lng != null
        ? { lat: row.current_lat, lng: row.current_lng }
        : null,
    preferredLocation: row.preferred_location ?? "",
    preferredGeo:
      row.preferred_lat != null && row.preferred_lng != null
        ? { lat: row.preferred_lat, lng: row.preferred_lng }
        : null,
    headline: row.headline ?? "",
    bio: row.bio ?? "",
    skills: parseJson<string[]>(row.skills, []),
    qualifications: parseJson(row.qualifications, []),
    employmentTypes: parseJson(row.employment_types, []),
    workModes: parseJson(row.work_modes, []),
    minSalary: nullableNumber(row.min_salary),
    availability: row.availability ?? "open",
    resumeUrl: row.resume_url ?? "",
    portfolioUrl: row.portfolio_url ?? "",
    profileVisibility: row.profile_visibility ?? "employers",
    aiInterviewConsent: bool(row.ai_interview_consent),
    onboardingComplete: bool(row.onboarding_complete),
    updatedAt: row.updated_at,
  };
}

function mapCompany(row: any): Company {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    name: row.name,
    legalName: row.legal_name ?? "",
    description: row.description ?? "",
    website: row.website ?? "",
    industry: row.industry ?? "",
    size: row.size ?? "",
    city: row.city ?? "",
    country: row.country ?? "",
    geo: row.lat != null && row.lng != null ? { lat: row.lat, lng: row.lng } : null,
    verificationStatus: row.verification_status ?? "unverified",
    isSample: bool(row.is_sample),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapJob(row: JobRow): Job {
  return {
    id: row.id,
    companyId: row.company_id,
    createdBy: row.created_by,
    title: row.title,
    profession: row.profession,
    description: row.description,
    responsibilities: parseJson<string[]>(row.responsibilities, []),
    requirements: parseJson<string[]>(row.requirements, []),
    skills: parseJson<string[]>(row.skills, []),
    experienceLevel: row.experience_level as Job["experienceLevel"],
    minExperienceYears: row.min_experience_years,
    employmentType: row.employment_type as Job["employmentType"],
    workMode: row.work_mode as Job["workMode"],
    city: row.city,
    region: row.region,
    country: row.country,
    geo: { lat: row.lat, lng: row.lng },
    salaryMin: nullableNumber(row.salary_min),
    salaryMax: nullableNumber(row.salary_max),
    currency: row.currency,
    salaryPeriod: row.salary_period as Job["salaryPeriod"],
    openings: row.openings,
    status: row.status as Job["status"],
    interviewEnabled: bool(row.interview_enabled),
    applicationDeadline: nullableString(row.application_deadline),
    publishedAt: nullableString(row.published_at),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isSample: bool(row.is_sample),
  };
}

function mapApplication(row: any): Application {
  return {
    id: row.id,
    jobId: row.job_id,
    candidateUserId: row.candidate_user_id,
    status: row.status,
    coverLetter: row.cover_letter ?? "",
    matchScore: nullableNumber(row.match_score),
    matchSummary: row.match_summary ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCareerTask(row: any): CareerTask {
  return {
    id: row.id,
    userId: row.user_id,
    skill: row.skill,
    targetRole: row.target_role,
    activity: row.activity,
    rationale: row.rationale,
    status: row.status,
    evidence: row.evidence,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapConversation(row: any): Conversation {
  return {
    id: row.id,
    jobId: row.job_id,
    applicationId: row.application_id,
    candidateUserId: row.candidate_user_id,
    employerUserId: row.employer_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
