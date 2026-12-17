import { describe, expect, it } from "vitest";

import {
  registerCandidateSchema,
  registerEmployerSchema,
  createJobSchema,
  patchJobSchema,
  candidateProfileSchema,
  applicationStatusSchema,
  interviewStartSchema,
  loginSchema,
} from "@/lib/validation";
import { PROFESSION_IDS } from "@/lib/professions";

function validCandidate() {
  return {
    role: "candidate" as const,
    email: "someone@example.com",
    password: "Demo#12345",
    fullName: "Priya Sharma",
    profession: "nurse",
    experienceLevel: "mid" as const,
    yearsExperience: 4,
    currentCityId: "bengaluru",
  };
}

function validJob() {
  return {
    title: "Registered Nurse — ICU",
    profession: "nurse",
    description: "A ward-based nursing role with shift patterns and handovers.",
    experienceLevel: "mid" as const,
    minExperienceYears: 2,
    employmentType: "full_time" as const,
    workMode: "onsite" as const,
    cityId: "bengaluru",
    cityName: "Bengaluru",
  };
}

describe("registerCandidateSchema", () => {
  it("accepts a valid candidate", () => {
    expect(registerCandidateSchema.safeParse(validCandidate()).success).toBe(true);
  });

  it("rejects a weak password (no number)", () => {
    const result = registerCandidateSchema.safeParse({
      ...validCandidate(),
      password: "onlyletters",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a short password", () => {
    const result = registerCandidateSchema.safeParse({
      ...validCandidate(),
      password: "Ab1",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown profession", () => {
    const result = registerCandidateSchema.safeParse({
      ...validCandidate(),
      profession: "astronaut",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a malformed email", () => {
    const result = registerCandidateSchema.safeParse({
      ...validCandidate(),
      email: "not-an-email",
    });
    expect(result.success).toBe(false);
  });

  it("requires a current city", () => {
    const candidate = validCandidate() as Record<string, unknown>;
    delete candidate.currentCityId;
    expect(registerCandidateSchema.safeParse(candidate).success).toBe(false);
  });

  it("rejects an out-of-range experience level", () => {
    const result = registerCandidateSchema.safeParse({
      ...validCandidate(),
      experienceLevel: "wizard",
    });
    expect(result.success).toBe(false);
  });
});

describe("registerEmployerSchema", () => {
  const validEmployer = () => ({
    role: "employer" as const,
    email: "hr@example.com",
    password: "Demo#12345",
    fullName: "Ravi Kumar",
    companyName: "Acme Hospitals",
    cityId: "bengaluru",
  });

  it("accepts a valid employer", () => {
    expect(registerEmployerSchema.safeParse(validEmployer()).success).toBe(true);
  });

  it("requires a company name", () => {
    const employer = validEmployer() as Record<string, unknown>;
    delete employer.companyName;
    expect(registerEmployerSchema.safeParse(employer).success).toBe(false);
  });

  it("rejects a one-character company name", () => {
    const result = registerEmployerSchema.safeParse({
      ...validEmployer(),
      companyName: "A",
    });
    expect(result.success).toBe(false);
  });
});

describe("createJobSchema", () => {
  it("accepts a valid vacancy", () => {
    expect(createJobSchema.safeParse(validJob()).success).toBe(true);
  });

  it("applies safe defaults (draft, interview enabled, INR, per year)", () => {
    const parsed = createJobSchema.parse(validJob());
    expect(parsed.status).toBe("draft");
    expect(parsed.interviewEnabled).toBe(true);
    expect(parsed.currency).toBe("INR");
    expect(parsed.salaryPeriod).toBe("year");
    expect(parsed.openings).toBe(1);
    expect(parsed.skills).toEqual([]);
  });

  it("rejects salaryMin greater than salaryMax", () => {
    const result = createJobSchema.safeParse({
      ...validJob(),
      salaryMin: 900000,
      salaryMax: 600000,
    });
    expect(result.success).toBe(false);
  });

  it("rejects a short description", () => {
    const result = createJobSchema.safeParse({
      ...validJob(),
      description: "Too short",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown profession", () => {
    const result = createJobSchema.safeParse({
      ...validJob(),
      profession: "astronaut",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a vacancy with no location", () => {
    const result = createJobSchema.safeParse({
      ...validJob(),
      cityId: undefined,
      cityName: undefined,
    });
    expect(result.success).toBe(false);
  });

  it("accepts a matching salary range", () => {
    const result = createJobSchema.safeParse({
      ...validJob(),
      salaryMin: 600000,
      salaryMax: 900000,
    });
    expect(result.success).toBe(true);
  });
});

describe("patchJobSchema", () => {
  it("allows a partial update", () => {
    const result = patchJobSchema.safeParse({ status: "published" });
    expect(result.success).toBe(true);
  });

  it("still rejects an inverted salary range", () => {
    const result = patchJobSchema.safeParse({ salaryMin: 5, salaryMax: 1 });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid status", () => {
    const result = patchJobSchema.safeParse({ status: "archived" });
    expect(result.success).toBe(false);
  });
});

describe("candidateProfileSchema", () => {
  it("accepts a partial update", () => {
    const result = candidateProfileSchema.safeParse({ headline: "ICU nurse" });
    expect(result.success).toBe(true);
  });

  it("rejects an unknown profession", () => {
    const result = candidateProfileSchema.safeParse({ profession: "astronaut" });
    expect(result.success).toBe(false);
  });

  it("rejects negative years of experience", () => {
    const result = candidateProfileSchema.safeParse({ yearsExperience: -1 });
    expect(result.success).toBe(false);
  });

  it("rejects more than 40 skills", () => {
    const skills = Array.from({ length: 41 }, (_, i) => `skill-${i}`);
    const result = candidateProfileSchema.safeParse({ skills });
    expect(result.success).toBe(false);
  });
});

describe("applicationStatusSchema", () => {
  it("accepts each of the eight documented statuses", () => {
    const statuses = [
      "submitted",
      "under_review",
      "interview_invited",
      "interview_completed",
      "shortlisted",
      "offer_made",
      "rejected",
      "withdrawn",
    ];
    for (const status of statuses) {
      expect(applicationStatusSchema.safeParse({ status }).success).toBe(true);
    }
  });

  it("rejects an unknown status", () => {
    const result = applicationStatusSchema.safeParse({ status: "ghosted" });
    expect(result.success).toBe(false);
  });
});

describe("interviewStartSchema", () => {
  it("requires explicit consent", () => {
    expect(
      interviewStartSchema.safeParse({ consent: false, applicationId: "abc123" }).success,
    ).toBe(false);
    expect(
      interviewStartSchema.safeParse({ consent: true, applicationId: "abc123" }).success,
    ).toBe(true);
  });

  it("requires an application id", () => {
    expect(interviewStartSchema.safeParse({ consent: true }).success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("requires both fields", () => {
    expect(loginSchema.safeParse({ email: "", password: "" }).success).toBe(false);
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "x" }).success,
    ).toBe(true);
  });
});

describe("profession guard", () => {
  it("every PROFESSION_IDS entry passes the profession refinement", () => {
    for (const id of PROFESSION_IDS) {
      expect(createJobSchema.safeParse({ ...validJob(), profession: id }).success).toBe(true);
    }
  });
});
