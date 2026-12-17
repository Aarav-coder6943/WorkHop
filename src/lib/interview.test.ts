import { describe, expect, it } from "vitest";

import {
  buildInterviewQuestions,
  buildRuleBasedReport,
  reportToStored,
} from "@/lib/interview";
import type { InterviewQuestion, Job } from "@/lib/types";

function makeJob(overrides: Partial<Job> = {}): Job {
  return {
    id: "job-1",
    companyId: "company-1",
    createdBy: "employer-1",
    title: "Registered Nurse — ICU",
    profession: "nurse",
    description: "Ward-based nursing role.",
    responsibilities: [],
    requirements: [],
    skills: ["Patient care", "Triage", "IV therapy"],
    experienceLevel: "mid",
    minExperienceYears: 2,
    employmentType: "full_time",
    workMode: "onsite",
    city: "Bengaluru",
    region: "Karnataka",
    country: "India",
    geo: { lat: 12.9716, lng: 77.5946 },
    salaryMin: null,
    salaryMax: null,
    currency: "INR",
    salaryPeriod: "year",
    openings: 1,
    status: "published",
    interviewEnabled: true,
    applicationDeadline: null,
    publishedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isSample: false,
    ...overrides,
  };
}

function makeQuestion(id: string, orderIndex: number, text: string): InterviewQuestion {
  return {
    id,
    sessionId: "session-1",
    orderIndex,
    category: "skill",
    question: text,
  };
}

/** Words we never want an interview question or report to lean on.
 *  Short terms are matched on word boundaries so "triage" doesn't trip "age". */
const PROTECTED_TERMS = [
  "age",
  "married",
  "marital",
  "gender",
  "religion",
  "caste",
  "disability",
  "pregnan",
  "ethnic",
  "nationality",
  "appearance",
  "accent",
  "photo",
  "height",
  "weight",
  "skin colour",
  "skin color",
];

function containsProtectedTerm(text: string): string | null {
  const lower = text.toLowerCase();
  for (const term of PROTECTED_TERMS) {
    const pattern =
      term.length <= 5 ? new RegExp(`\\b${term}\\b`) : new RegExp(term);
    if (pattern.test(lower)) return term;
  }
  return null;
}

describe("buildInterviewQuestions", () => {
  it("produces a question per skill plus motivation and situational questions", () => {
    const questions = buildInterviewQuestions(makeJob(), "Priya");
    expect(questions.length).toBeGreaterThanOrEqual(5);
    const categories = questions.map((q) => q.category);
    expect(categories).toContain("motivation");
    expect(categories).toContain("skill");
    expect(categories).toContain("situational");
    expect(categories).toContain("availability");
    expect(categories).toContain("reflection");
  });

  it("references the job's real skills", () => {
    const questions = buildInterviewQuestions(makeJob(), "Priya");
    const joined = questions.map((q) => q.question).join(" ");
    expect(joined).toContain("Patient care");
  });

  it("never asks about protected characteristics", () => {
    const questions = buildInterviewQuestions(makeJob(), "Priya");
    const text = questions.map((q) => q.question).join(" ");
    expect(containsProtectedTerm(text)).toBeNull();
  });

  it("works with an unnamed candidate", () => {
    const questions = buildInterviewQuestions(makeJob(), "");
    expect(questions.length).toBeGreaterThan(0);
  });
});

describe("buildRuleBasedReport", () => {
  it("quotes the candidate's own words as evidence", () => {
    const job = makeJob();
    const questions = buildInterviewQuestions(job, "Priya");
    const pairs = questions.map((question, index) => ({
      question: makeQuestion(`q-${index}`, index, question.question),
      answer:
        index === 0
          ? "I am passionate about patient care and have used it daily for four years on the ICU ward."
          : "I triage incoming cases using a standard protocol and document every decision.",
    }));

    const report = buildRuleBasedReport(job, pairs);
    expect(report.strengths.length).toBeGreaterThan(0);
    const quoted = report.strengths.map((s) => s.evidence).join(" ");
    expect(quoted.toLowerCase()).toContain("patient care");
    // Evidence must be the candidate's own words, not an invented quote.
    expect(quoted).toContain("“");
    expect(quoted).toContain("”");
  });

  it("flags unanswered requirements as gaps", () => {
    const job = makeJob(); // skills: Patient care, Triage, IV therapy
    const questions = buildInterviewQuestions(job, "Priya");
    const pairs = questions.map((question, index) => ({
      question: makeQuestion(`q-${index}`, index, question.question),
      answer: index === 0 ? "I have four years of patient care experience on the ward." : "",
    }));

    const report = buildRuleBasedReport(job, pairs);
    expect(report.gaps.length).toBeGreaterThan(0);
    expect(report.gaps.some((g) => g.title.includes("IV therapy"))).toBe(true);
    expect(report.gaps.some((g) => g.title === "Incomplete answer")).toBe(true);
  });

  it("recommends not_enough_evidence when nothing usable was answered", () => {
    const job = makeJob();
    const questions = buildInterviewQuestions(job, "Priya");
    const pairs = questions.map((question, index) => ({
      question: makeQuestion(`q-${index}`, index, question.question),
      answer: "",
    }));

    const report = buildRuleBasedReport(job, pairs);
    expect(report.recommendation).toBe("not_enough_evidence");
    expect(report.evidenceCoverage).toBe(0);
    expect(report.summary.toLowerCase()).toContain("no usable answers");
  });

  it("recommends proceed when coverage is high", () => {
    const job = makeJob();
    const questions = buildInterviewQuestions(job, "Priya");
    const pairs = questions.map((question, index) => ({
      question: makeQuestion(`q-${index}`, index, question.question),
      answer:
        "I used patient care and triage and IV therapy every shift, documenting each step for handover so the team could rely on the record.",
    }));

    const report = buildRuleBasedReport(job, pairs);
    expect(report.recommendation).toBe("proceed");
    expect(report.evidenceCoverage).toBeGreaterThanOrEqual(60);
  });

  it("never assesses protected characteristics", () => {
    const job = makeJob();
    const questions = buildInterviewQuestions(job, "Priya");
    const pairs = questions.map((question, index) => ({
      question: makeQuestion(`q-${index}`, index, question.question),
      answer: "A concrete example involving patient care and triage on a busy shift.",
    }));
    const report = buildRuleBasedReport(job, pairs);
    const text = `${report.summary} ${report.strengths
      .map((s) => `${s.title} ${s.evidence}`)
      .join(" ")}`;
    expect(containsProtectedTerm(text)).toBeNull();
    expect(report.summary.toLowerCase()).toContain("advisory");
  });
});

describe("reportToStored", () => {
  it("wraps a built report for persistence with the right source", () => {
    const job = makeJob();
    const questions = buildInterviewQuestions(job, "Priya");
    const pairs = questions.map((question, index) => ({
      question: makeQuestion(`q-${index}`, index, question.question),
      answer: "Patient care and triage were part of my documented daily routine.",
    }));
    const report = buildRuleBasedReport(job, pairs);
    const stored = reportToStored("session-1", report, "rule-based");

    expect(stored.sessionId).toBe("session-1");
    expect(stored.generatedBy).toBe("rule-based");
    expect(stored.recommendation).toBe(report.recommendation);
    expect(stored.evidenceCoverage).toBe(report.evidenceCoverage);
    expect(stored.advisory).toBe(true);
  });
});
