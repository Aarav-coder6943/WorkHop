import { describe, expect, it } from "vitest";

import {
  MATCH_WEIGHTS,
  skillsOverlap,
  scoreJob,
} from "@/lib/matching";
import type { CandidateProfile, Job } from "@/lib/types";

function makeProfile(overrides: Partial<CandidateProfile> = {}): CandidateProfile {
  return {
    userId: "user-1",
    fullName: "Priya Sharma",
    profession: "nurse",
    experienceLevel: "mid",
    yearsExperience: 4,
    currentCity: "Bengaluru",
    currentGeo: { lat: 12.9716, lng: 77.5946 },
    preferredLocation: "Bengaluru",
    preferredGeo: null,
    headline: "ICU nurse",
    bio: "Experienced ICU nurse.",
    skills: ["Patient care", "Triage"],
    qualifications: [],
    employmentTypes: ["full_time"],
    workModes: ["onsite"],
    minSalary: 600000,
    availability: "open",
    resumeUrl: "",
    portfolioUrl: "",
    profileVisibility: "employers",
    aiInterviewConsent: false,
    onboardingComplete: true,
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeJob(overrides: Partial<Job> = {}): Job {
  return {
    id: "job-1",
    companyId: "company-1",
    createdBy: "employer-1",
    title: "Registered Nurse — ICU",
    profession: "nurse",
    description: "Ward-based nursing role.",
    responsibilities: ["Patient care"],
    requirements: ["Registration"],
    skills: ["Patient care", "Triage", "IV therapy"],
    experienceLevel: "mid",
    minExperienceYears: 2,
    employmentType: "full_time",
    workMode: "onsite",
    city: "Bengaluru",
    region: "Karnataka",
    country: "India",
    geo: { lat: 12.9716, lng: 77.5946 },
    salaryMin: 600000,
    salaryMax: 900000,
    currency: "INR",
    salaryPeriod: "year",
    openings: 1,
    status: "published",
    interviewEnabled: true,
    applicationDeadline: null,
    publishedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isSample: false,
    ...overrides,
  };
}

describe("MATCH_WEIGHTS", () => {
  it("sums to exactly 100 so the score is a percentage", () => {
    const total = Object.values(MATCH_WEIGHTS).reduce((sum, w) => sum + w, 0);
    expect(total).toBe(100);
  });
});

describe("skillsOverlap", () => {
  it("normalises case and whitespace before comparing", () => {
    const result = skillsOverlap(
      ["  Patient Care ", "triAGE"],
      ["Patient care", "Triage", "IV therapy"],
    );
    expect(result.matched).toEqual(["Patient care", "Triage"]);
    expect(result.missing).toEqual(["IV therapy"]);
  });

  it("returns every job skill as missing when the profile has none", () => {
    const result = skillsOverlap([], ["A", "B"]);
    expect(result.matched).toEqual([]);
    expect(result.missing).toEqual(["A", "B"]);
  });
});

describe("scoreJob", () => {
  it("is deterministic for identical inputs", () => {
    const profile = makeProfile();
    const job = makeJob();
    const first = scoreJob(profile, job);
    const second = scoreJob(profile, job);
    expect(first.score).toBe(second.score);
    expect(first.components).toEqual(second.components);
  });

  it("caps every component at its own maximum", () => {
    const result = scoreJob(makeProfile(), makeJob());
    for (const component of result.components) {
      expect(component.score).toBeGreaterThanOrEqual(0);
      expect(component.score).toBeLessThanOrEqual(component.max);
    }
  });

  it("keeps the total score within 0..100", () => {
    const result = scoreJob(makeProfile(), makeJob());
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("scores a perfect profession + skills + experience + location match highly", () => {
    const profile = makeProfile({
      profession: "nurse",
      skills: ["Patient care", "Triage", "IV therapy"],
      yearsExperience: 5,
      workModes: ["onsite"],
      currentCity: "Bengaluru",
    });
    const job = makeJob();
    const result = scoreJob(profile, job, { lat: 12.9716, lng: 77.5946 });
    expect(result.score).toBeGreaterThanOrEqual(85);
    expect(result.matchedSkills).toEqual(["Patient care", "Triage", "IV therapy"]);
    expect(result.missingSkills).toEqual([]);
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it("scores a mismatched profile low and lists missing skills", () => {
    const profile = makeProfile({
      profession: "chef",
      skills: ["Knife skills"],
      yearsExperience: 0,
      workModes: ["remote"],
      currentCity: "Delhi",
    });
    const result = scoreJob(profile, makeJob());
    expect(result.score).toBeLessThan(45);
    expect(result.missingSkills.length).toBeGreaterThan(0);
  });

  it("handles a null profile without throwing", () => {
    const result = scoreJob(null, makeJob());
    expect(result.score).toBe(0);
    expect(result.components).toEqual([]);
    expect(result.summary).toContain("Complete your profile");
  });

  it("still returns a distance when the profile is null", () => {
    const result = scoreJob(null, makeJob(), { lat: 12.9716, lng: 77.5946 });
    expect(result.distanceKm).toBe(0);
  });
});
