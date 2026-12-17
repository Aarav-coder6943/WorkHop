import type {
  Application,
  ApplicationEvent,
  ApplicationStatus,
  ApplicationWithCandidate,
  ApplicationWithJob,
  CareerTask,
  Company,
  Conversation,
  Conversation as ConversationType,
  CandidateProfile,
  EmploymentType,
  EmployerProfile,
  ExperienceLevel,
  InterviewAnswer,
  InterviewQuestion,
  InterviewReport,
  InterviewSession,
  Job,
  JobListItem,
  JobReport,
  JobStatus,
  Message,
  Notification,
  Role,
  Session,
  User,
  WorkMode,
} from "@/lib/types";

export interface JobQuery {
  professions?: string[];
  employmentTypes?: EmploymentType[];
  workModes?: WorkMode[];
  experienceLevels?: ExperienceLevel[];
  /** When set, only jobs requiring at most this many years of experience. */
  maxRequiredYears?: number;
  /** Annual salary overlap, in job currency units. */
  salaryMin?: number;
  salaryMax?: number;
  city?: string;
  query?: string;
  status?: JobStatus | "open" | "all";
  companyId?: string;
  excludeIds?: string[];
  limit?: number;
}

export interface NewUser {
  email: string;
  passwordHash: string;
  role: Role;
}

export interface NewJob {
  companyId: string;
  createdBy: string;
  title: string;
  profession: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  skills: string[];
  experienceLevel: ExperienceLevel;
  minExperienceYears: number;
  employmentType: EmploymentType;
  workMode: WorkMode;
  city: string;
  region: string;
  country: string;
  lat: number;
  lng: number;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  salaryPeriod: "year" | "month";
  openings: number;
  status: JobStatus;
  interviewEnabled: boolean;
  applicationDeadline: string | null;
  isSample?: boolean;
}

/**
 * Repository interface for WorkHop.
 *
 * The local implementation (`local.ts`) runs on SQLite via `node:sqlite` and is
 * what this build executes. The Supabase/PostgreSQL adapter documented in
 * `docs/DATABASE.md` implements exactly this interface — swap it in `index.ts`
 * when credentials are available. Authorization checks live above this layer
 * (route handlers) and are mirrored by Postgres RLS policies.
 */
export interface WorkHopStore {
  readonly mode: "local" | "supabase";

  // --- Users -------------------------------------------------------------
  createUser(input: NewUser): User;
  getUserByEmail(email: string): { user: User; passwordHash: string } | null;
  getUserById(id: string): User | null;
  updateUserPassword(id: string, passwordHash: string): void;
  /** Account deletion: cascades to all personal data. */
  deleteUser(id: string): void;

  // --- Sessions ----------------------------------------------------------
  createSession(token: string, userId: string, expiresAt: string): void;
  getSession(token: string): Session | null;
  deleteSession(token: string): void;
  deleteSessionsForUser(userId: string): void;

  // --- Password recovery -------------------------------------------------
  createPasswordReset(token: string, userId: string, expiresAt: string): void;
  getPasswordReset(token: string): { userId: string } | null;
  deletePasswordReset(token: string): void;

  // --- Candidate profile -------------------------------------------------
  getCandidateProfile(userId: string): CandidateProfile | null;
  ensureCandidateProfile(userId: string, fullName: string): CandidateProfile;
  upsertCandidateProfile(
    userId: string,
    patch: Partial<CandidateProfile>,
  ): CandidateProfile;

  // --- Companies / employer profile --------------------------------------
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
  }): Company;
  getCompany(id: string): Company | null;
  getCompanyByOwner(ownerUserId: string): Company | null;
  /** Every company owned by this user (the demo employer owns the sample set). */
  listCompaniesByOwner(ownerUserId: string): Company[];
  updateCompany(id: string, patch: Partial<Company>): Company;
  getEmployerProfile(userId: string): EmployerProfile | null;
  upsertEmployerProfile(
    userId: string,
    patch: Partial<EmployerProfile>,
  ): EmployerProfile;

  // --- Jobs --------------------------------------------------------------
  createJob(input: NewJob): Job;
  getJob(id: string): Job | null;
  getJobWithCompany(id: string): (Job & { company: Company | null }) | null;
  updateJob(id: string, patch: Partial<Job>): Job;
  listJobs(query: JobQuery): JobListItem[];
  listCompanyJobs(companyId: string): JobListItem[];
  countPublishedJobs(): number;

  // --- Applications ------------------------------------------------------
  createApplication(input: {
    jobId: string;
    candidateUserId: string;
    coverLetter: string;
    matchScore: number | null;
    matchSummary: string;
  }): Application;
  getApplication(id: string): Application | null;
  getApplicationWithJob(id: string): ApplicationWithJob | null;
  findApplication(jobId: string, candidateUserId: string): Application | null;
  listApplicationsForCandidate(userId: string): ApplicationWithJob[];
  listApplicationsForJob(jobId: string): ApplicationWithCandidate[];
  updateApplication(id: string, patch: Partial<Application>): Application;
  addApplicationEvent(event: {
    applicationId: string;
    fromStatus: ApplicationStatus | null;
    toStatus: ApplicationStatus;
    actorUserId: string;
    note?: string;
  }): ApplicationEvent;
  listApplicationEvents(applicationId: string): ApplicationEvent[];

  // --- Saved jobs --------------------------------------------------------
  saveJob(userId: string, jobId: string): void;
  unsaveJob(userId: string, jobId: string): void;
  isJobSaved(userId: string, jobId: string): boolean;
  listSavedJobIds(userId: string): string[];

  // --- Interviews --------------------------------------------------------
  createInterviewSession(input: {
    applicationId: string;
    jobId: string;
    candidateUserId: string;
    consentGiven: boolean;
  }): InterviewSession;
  getInterviewSession(id: string): InterviewSession | null;
  getInterviewSessionByApplication(applicationId: string): InterviewSession | null;
  updateInterviewSession(
    id: string,
    patch: Partial<InterviewSession>,
  ): InterviewSession;
  createInterviewQuestions(
    sessionId: string,
    questions: Array<{ question: string; category: string }>,
  ): InterviewQuestion[];
  listInterviewQuestions(sessionId: string): InterviewQuestion[];
  saveInterviewAnswer(questionId: string, answer: string): void;
  getInterviewAnswers(sessionId: string): InterviewAnswer[];
  saveInterviewReport(report: Omit<InterviewReport, "id" | "createdAt">): void;
  getInterviewReport(sessionId: string): InterviewReport | null;

  // --- Career development ------------------------------------------------
  listCareerTasks(userId: string): CareerTask[];
  findCareerTask(userId: string, skill: string, targetRole: string): CareerTask | null;
  createCareerTask(input: {
    userId: string;
    skill: string;
    targetRole: string;
    activity: string;
    rationale: string;
  }): CareerTask;
  updateCareerTask(id: string, patch: Partial<CareerTask>): CareerTask;

  // --- Notifications ------------------------------------------------------
  createNotification(input: {
    userId: string;
    type: string;
    title: string;
    body: string;
    link: string;
  }): Notification;
  listNotifications(userId: string, limit?: number): Notification[];
  markNotificationRead(id: string, userId: string): void;
  markAllNotificationsRead(userId: string): void;

  // --- Messaging ----------------------------------------------------------
  getOrCreateConversation(input: {
    jobId: string | null;
    applicationId: string | null;
    candidateUserId: string;
    employerUserId: string;
  }): ConversationType;
  getConversation(id: string): Conversation | null;
  listConversations(
    userId: string,
  ): Array<Conversation & { otherName: string; lastMessage: string; lastAt: string; unread: number }>;
  addMessage(input: {
    conversationId: string;
    senderUserId: string;
    body: string;
  }): Message;
  listMessages(conversationId: string): Message[];
  markConversationRead(conversationId: string, userId: string): void;

  // --- Trust & safety -----------------------------------------------------
  createJobReport(input: {
    jobId: string;
    reporterUserId: string;
    reason: string;
    details: string;
  }): JobReport;
}
