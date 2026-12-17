/**
 * WorkHop core domain types.
 * These types are shared by the data layer, API routes and UI.
 * They mirror the Supabase schema in `supabase/migrations`.
 */

export type Role = "candidate" | "employer";

export type ExperienceLevel =
  | "entry"
  | "junior"
  | "mid"
  | "senior"
  | "lead"
  | "executive";

export type EmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "internship"
  | "freelance";

export type WorkMode = "remote" | "hybrid" | "onsite";

export type JobStatus = "draft" | "published" | "paused" | "closed";

export type ApplicationStatus =
  | "submitted"
  | "under_review"
  | "interview_invited"
  | "interview_completed"
  | "shortlisted"
  | "offer_made"
  | "rejected"
  | "withdrawn";

export type VerificationStatus = "unverified" | "pending" | "verified";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface User {
  id: string;
  email: string;
  role: Role;
  createdAt: string;
  emailVerified: boolean;
}

export interface CandidateProfile {
  userId: string;
  fullName: string;
  profession: string;
  experienceLevel: ExperienceLevel;
  yearsExperience: number;
  /** City-level location only. Precise addresses are never collected. */
  currentCity: string;
  currentGeo: GeoPoint | null;
  preferredLocation: string;
  preferredGeo: GeoPoint | null;
  headline: string;
  bio: string;
  skills: string[];
  qualifications: Qualification[];
  employmentTypes: EmploymentType[];
  workModes: WorkMode[];
  minSalary: number | null;
  availability: "immediate" | "within_month" | "within_quarter" | "open";
  resumeUrl: string;
  portfolioUrl: string;
  /** Visibility of profile to employers. */
  profileVisibility: "hidden" | "employers" | "all";
  aiInterviewConsent: boolean;
  onboardingComplete: boolean;
  updatedAt: string;
}

export interface Qualification {
  title: string;
  institution: string;
  year: string;
}

export interface Company {
  id: string;
  ownerUserId: string;
  name: string;
  legalName: string;
  description: string;
  website: string;
  industry: string;
  size: string;
  city: string;
  country: string;
  geo: GeoPoint | null;
  verificationStatus: VerificationStatus;
  /** Demo listings are clearly labelled as sample data in the UI. */
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmployerProfile {
  userId: string;
  fullName: string;
  jobTitle: string;
  companyId: string;
  updatedAt: string;
}

export interface Job {
  id: string;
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
  geo: GeoPoint;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  salaryPeriod: "year" | "month";
  openings: number;
  status: JobStatus;
  interviewEnabled: boolean;
  applicationDeadline: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** True for seeded sample listings — labelled everywhere in the UI. */
  isSample: boolean;
}

export interface JobWithCompany extends Job {
  company: Company | null;
}

export interface Application {
  id: string;
  jobId: string;
  candidateUserId: string;
  status: ApplicationStatus;
  coverLetter: string;
  matchScore: number | null;
  matchSummary: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationWithJob extends Application {
  job: JobWithCompany | null;
}

export interface ApplicationWithCandidate extends Application {
  candidate: {
    fullName: string;
    profession: string;
    experienceLevel: ExperienceLevel;
    yearsExperience: number;
    skills: string[];
    qualifications: Qualification[];
    headline: string;
    city: string;
    profileVisibility: string;
  } | null;
}

export interface ApplicationEvent {
  id: string;
  applicationId: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  actorUserId: string;
  note: string;
  createdAt: string;
}

export type InterviewSessionStatus = "in_progress" | "completed";

export interface InterviewSession {
  id: string;
  applicationId: string;
  jobId: string;
  candidateUserId: string;
  consentGiven: boolean;
  status: InterviewSessionStatus;
  currentQuestion: number;
  startedAt: string;
  completedAt: string | null;
}

export interface InterviewQuestion {
  id: string;
  sessionId: string;
  orderIndex: number;
  question: string;
  category: string;
}

export interface InterviewAnswer {
  id: string;
  questionId: string;
  answer: string;
}

export interface InterviewReport {
  id: string;
  sessionId: string;
  summary: string;
  strengths: InterviewFinding[];
  gaps: InterviewFinding[];
  recommendation: "proceed" | "review" | "not_enough_evidence";
  evidenceCoverage: number;
  generatedBy: "ai" | "rule-based";
  createdAt: string;
  /** AI assessments are advisory; employers must review the evidence. */
  advisory: true;
}

export interface InterviewFinding {
  title: string;
  evidence: string;
  questionId: string | null;
}

export type CareerTaskStatus = "suggested" | "in_progress" | "completed";

export interface CareerTask {
  id: string;
  userId: string;
  skill: string;
  targetRole: string;
  activity: string;
  rationale: string;
  status: CareerTaskStatus;
  evidence: string;
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  jobId: string | null;
  applicationId: string | null;
  candidateUserId: string;
  employerUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderUserId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface JobReport {
  id: string;
  jobId: string;
  reporterUserId: string;
  reason: string;
  details: string;
  status: "open" | "reviewed" | "actioned";
  createdAt: string;
}

export interface Session {
  token: string;
  userId: string;
  expiresAt: string;
}

/** Compact job shape used by the map and list view. */
export interface JobListItem extends Job {
  companyName: string;
  companySample: boolean;
  matchScore?: number | null;
  matchSummary?: string;
  distanceKm?: number | null;
}
