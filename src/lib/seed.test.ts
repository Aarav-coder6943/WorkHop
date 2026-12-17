import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LocalStore } from "@/lib/db/local";
import { seedDemoData } from "@/lib/seed";

let dir: string;
let dbPath: string;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "workhop-seed-"));
  dbPath = join(dir, "test.sqlite");
});

afterAll(() => {
  // LocalStore keeps its SQLite handle open (no public close), and Windows
  // locks the file, so removal is best-effort and safe to ignore.
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    /* ignore — the OS temp dir will be cleaned up */
  }
});

describe("seedDemoData", () => {
  it("populates sample vacancies on first run", () => {
    const store = new LocalStore(dbPath);
    seedDemoData(store);
    const jobs = store.listJobs({ status: "all", limit: 1000 });
    expect(jobs.length).toBeGreaterThan(0);
  });

  it("labels every seeded vacancy as sample data", () => {
    const store = new LocalStore(dbPath);
    const jobs = store.listJobs({ status: "all", limit: 1000 });
    for (const job of jobs) {
      expect(job.isSample).toBe(true);
    }
  });

  it("gives every seeded vacancy a valid city-level location", () => {
    const store = new LocalStore(dbPath);
    const jobs = store.listJobs({ status: "all", limit: 1000 });
    for (const job of jobs) {
      expect(job.geo.lat).toBeGreaterThanOrEqual(-90);
      expect(job.geo.lat).toBeLessThanOrEqual(90);
      expect(job.geo.lng).toBeGreaterThanOrEqual(-180);
      expect(job.geo.lng).toBeLessThanOrEqual(180);
      expect(job.city.length).toBeGreaterThan(0);
    }
  });

  it("is idempotent: a second run adds nothing", () => {
    const store = new LocalStore(dbPath);
    const before = store.listJobs({ status: "all", limit: 1000 }).length;
    seedDemoData(store);
    const after = store.listJobs({ status: "all", limit: 1000 }).length;
    expect(after).toBe(before);
  });

  it("seeds demo accounts for both roles", () => {
    const store = new LocalStore(dbPath);
    const candidate = store.getUserByEmail("priya@workhop.dev");
    const employer = store.getUserByEmail("ravi@workhop.dev");
    expect(candidate?.user.role).toBe("candidate");
    expect(employer?.user.role).toBe("employer");
  });

  it("clusters the demo vacancies around the Ludhiana hub", () => {
    const store = new LocalStore(dbPath);
    const jobs = store.listJobs({ status: "all", limit: 1000 });
    const ludhiana = jobs.filter((job) => job.city === "Ludhiana");
    expect(ludhiana.length).toBeGreaterThanOrEqual(30);
    // Nearby Punjab cities make the first map frame a populated local view.
    const nearby = jobs.filter((job) =>
      ["Jalandhar", "Hoshiarpur", "Patiala", "Chandigarh", "Mohali"].includes(job.city),
    );
    expect(nearby.length).toBeGreaterThanOrEqual(8);
  });

  it("seeds an application pipeline covering every status", () => {
    const store = new LocalStore(dbPath);
    const employer = store.getUserByEmail("ravi@workhop.dev")!;
    const statuses = new Set<string>();
    let total = 0;
    for (const company of store.listCompaniesByOwner(employer.user.id)) {
      for (const job of store.listCompanyJobs(company.id)) {
        for (const application of store.listApplicationsForJob(job.id)) {
          total += 1;
          statuses.add(application.status);
        }
      }
    }
    expect(total).toBeGreaterThanOrEqual(30);
    const expected = [
      "submitted",
      "under_review",
      "interview_invited",
      "interview_completed",
      "shortlisted",
      "offer_made",
      "rejected",
      "withdrawn",
    ];
    for (const status of expected) {
      expect(statuses.has(status)).toBe(true);
    }
  });

  it("scores seeded applications with real match data", () => {
    const store = new LocalStore(dbPath);
    const simran = store.getUserByEmail("simran@workhop.dev");
    expect(simran).not.toBeNull();
    const applications = store.listApplicationsForCandidate(simran!.user.id);
    expect(applications.length).toBeGreaterThanOrEqual(3);
    for (const application of applications) {
      expect(typeof application.matchScore).toBe("number");
      expect(application.matchSummary.length).toBeGreaterThan(10);
      expect(application.coverLetter.length).toBeGreaterThan(30);
    }
    // The strong-fit application should score as a real match, not a stub.
    const offer = applications.find((a) => a.status === "offer_made");
    expect(offer?.matchScore ?? 0).toBeGreaterThanOrEqual(70);
  });

  it("seeds interview sessions with advisory rule-based reports", () => {
    const store = new LocalStore(dbPath);
    const simran = store.getUserByEmail("simran@workhop.dev")!;
    const applications = store.listApplicationsForCandidate(simran.user.id);
    const offered = applications.find((a) => a.status === "offer_made");
    expect(offered).toBeTruthy();
    const session = store.getInterviewSessionByApplication(offered!.id);
    expect(session?.status).toBe("completed");
    const report = store.getInterviewReport(session!.id);
    expect(report).not.toBeNull();
    expect(report!.generatedBy).toBe("rule-based");
    expect(report!.advisory).toBe(true);
    expect(report!.strengths.length).toBeGreaterThan(0);
    expect(report!.summary).toContain("advisory");
  });

  it("seeds conversations, saved jobs and career tasks for candidates", () => {
    const store = new LocalStore(dbPath);
    const simran = store.getUserByEmail("simran@workhop.dev")!;
    const saved = store.listSavedJobIds(simran.user.id);
    expect(saved.length).toBeGreaterThan(0);
    const tasks = store.listCareerTasks(simran.user.id);
    expect(tasks.length).toBeGreaterThan(0);
    const conversations = store.listConversations(simran.user.id);
    expect(conversations.length).toBeGreaterThan(0);
    expect(conversations[0].lastMessage.length).toBeGreaterThan(0);
  });
});
