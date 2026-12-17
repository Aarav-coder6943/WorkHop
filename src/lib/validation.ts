import { z } from "zod";

import { PROFESSION_IDS } from "@/lib/professions";

export const APPLICATION_STATUSES = [
  "submitted",
  "under_review",
  "interview_invited",
  "interview_completed",
  "shortlisted",
  "offer_made",
  "rejected",
  "withdrawn",
] as const;

export const EMPLOYMENT_TYPES = [
  "full_time",
  "part_time",
  "contract",
  "internship",
  "freelance",
] as const;

export const WORK_MODES = ["remote", "hybrid", "onsite"] as const;

export const EXPERIENCE_LEVELS = [
  "entry",
  "junior",
  "mid",
  "senior",
  "lead",
  "executive",
] as const;

const email = z.email("Enter a valid email address").max(200);
const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(200, "Password is too long")
  .refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), {
    message: "Include at least one letter and one number",
  });

const profession = z.string().refine((v) => PROFESSION_IDS.includes(v), {
  message: "Choose a profession from the list",
});

const geo = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

const cityRef = z.string().min(1, "Choose a location");

export const registerCandidateSchema = z.object({
  email,
  password,
  fullName: z.string().trim().min(2, "Enter your name").max(120),
  profession,
  experienceLevel: z.enum(EXPERIENCE_LEVELS),
  yearsExperience: z.number().int().min(0).max(50).optional(),
  currentCityId: cityRef,
  preferredCityId: cityRef.optional(),
});
export type RegisterCandidateInput = z.infer<typeof registerCandidateSchema>;

export const registerEmployerSchema = z.object({
  email,
  password,
  fullName: z.string().trim().min(2, "Enter your name").max(120),
  jobTitle: z.string().trim().max(120).optional(),
  companyName: z.string().trim().min(2, "Enter the company name").max(160),
  industry: z.string().trim().max(120).optional(),
  cityId: cityRef,
  website: z.string().trim().max(300).optional(),
});
export type RegisterEmployerInput = z.infer<typeof registerEmployerSchema>;

/** Registration is a discriminated union on account role. */
export const registerSchema = z.discriminatedUnion("role", [
  registerCandidateSchema.extend({ role: z.literal("candidate") }),
  registerEmployerSchema.extend({ role: z.literal("employer") }),
]);

export const loginSchema = z.object({
  email: z.string().trim().min(1).max(200),
  password: z.string().min(1, "Enter your password").max(200),
});

export const forgotSchema = z.object({ email: z.string().trim().min(1).max(200) });

export const resetSchema = z.object({
  token: z.string().min(10),
  password,
});

export const candidateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  profession: profession.optional(),
  experienceLevel: z.enum(EXPERIENCE_LEVELS).optional(),
  yearsExperience: z.number().int().min(0).max(50).optional(),
  currentCity: z.string().trim().max(160).optional(),
  currentGeo: geo.nullable().optional(),
  preferredLocation: z.string().trim().max(160).optional(),
  preferredGeo: geo.nullable().optional(),
  headline: z.string().trim().max(180).optional(),
  bio: z.string().trim().max(3000).optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(40).optional(),
  qualifications: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(140),
        institution: z.string().trim().max(140).default(""),
        year: z.string().trim().max(12).default(""),
      }),
    )
    .max(20)
    .optional(),
  employmentTypes: z.array(z.enum(EMPLOYMENT_TYPES)).max(5).optional(),
  workModes: z.array(z.enum(WORK_MODES)).max(3).optional(),
  minSalary: z.number().int().min(0).max(100_000_000).nullable().optional(),
  availability: z
    .enum(["immediate", "within_month", "within_quarter", "open"])
    .optional(),
  resumeUrl: z.string().trim().max(300).optional(),
  portfolioUrl: z.string().trim().max(300).optional(),
  profileVisibility: z.enum(["hidden", "employers", "all"]).optional(),
  aiInterviewConsent: z.boolean().optional(),
  onboardingComplete: z.boolean().optional(),
});
export type CandidateProfileInput = z.infer<typeof candidateProfileSchema>;

export const companySchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  legalName: z.string().trim().max(200).optional(),
  description: z.string().trim().max(3000).optional(),
  website: z.string().trim().max(300).optional(),
  industry: z.string().trim().max(120).optional(),
  size: z.string().trim().max(60).optional(),
  city: z.string().trim().max(160).optional(),
  country: z.string().trim().max(120).optional(),
});

const jobCore = {
  title: z.string().trim().min(3, "Title is too short").max(140),
  profession,
  description: z.string().trim().min(20, "Add a job description").max(5000),
  responsibilities: z.array(z.string().trim().min(1).max(240)).max(12).default([]),
  requirements: z.array(z.string().trim().min(1).max(240)).max(12).default([]),
  skills: z.array(z.string().trim().min(1).max(60)).max(25).default([]),
  experienceLevel: z.enum(EXPERIENCE_LEVELS),
  minExperienceYears: z.number().int().min(0).max(40),
  employmentType: z.enum(EMPLOYMENT_TYPES),
  workMode: z.enum(WORK_MODES),
  cityId: z.string().optional(),
  cityName: z.string().trim().max(160).optional(),
  salaryMin: z.number().int().min(0).max(100_000_000).nullable().default(null),
  salaryMax: z.number().int().min(0).max(100_000_000).nullable().default(null),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).default("INR"),
  salaryPeriod: z.enum(["year", "month"]).default("year"),
  openings: z.number().int().min(1).max(99).default(1),
  status: z.enum(["draft", "published"]).default("draft"),
  interviewEnabled: z.boolean().default(true),
  applicationDeadline: z.string().datetime().nullable().default(null),
};

export const createJobSchema = z
  .object(jobCore)
  .refine((v) => Boolean(v.cityId || v.cityName), {
    message: "Choose the job location",
    path: ["cityId"],
  })
  .refine((v) => v.salaryMin == null || v.salaryMax == null || v.salaryMin <= v.salaryMax, {
    message: "Minimum salary cannot exceed maximum salary",
    path: ["salaryMax"],
  });
export type CreateJobInput = z.infer<typeof createJobSchema>;

export const patchJobSchema = z
  .object({ ...jobCore, status: z.enum(["draft", "published", "paused", "closed"]) })
  .partial()
  .refine((v) => v.salaryMin == null || v.salaryMax == null || v.salaryMin <= v.salaryMax, {
    message: "Minimum salary cannot exceed maximum salary",
    path: ["salaryMax"],
  });

export const applySchema = z.object({
  coverLetter: z.string().trim().max(2000).optional().default(""),
});

export const applicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  note: z.string().trim().max(600).optional().default(""),
});

export const saveJobSchema = z.object({ saved: z.boolean() });

export const interviewStartSchema = z.object({
  consent: z.literal(true),
  applicationId: z.string().min(6, "applicationId is required"),
});

export const interviewAnswerSchema = z.object({
  questionId: z.string().min(6),
  answer: z.string().trim().max(4000).default(""),
});

export const careerUpdateSchema = z
  .object({
    status: z.enum(["suggested", "in_progress", "completed"]).optional(),
    evidence: z.string().trim().max(1000).optional(),
  })
  .refine((v) => v.status !== undefined || v.evidence !== undefined, {
    message: "Nothing to update",
  });

export const conversationCreateSchema = z.object({
  jobId: z.string().optional(),
  applicationId: z.string().optional(),
  body: z.string().trim().min(1, "Write a message").max(2000).optional(),
});

export const messageSchema = z.object({
  body: z.string().trim().min(1, "Write a message").max(2000),
});

export const jobReportSchema = z.object({
  reason: z.enum([
    "misleading",
    "scam_or_fraud",
    "discriminatory",
    "not_a_real_job",
    "privacy_concern",
    "other",
  ]),
  details: z.string().trim().max(1500).default(""),
});

export const notificationReadSchema = z.object({
  id: z.string().optional(),
  all: z.boolean().optional(),
});
