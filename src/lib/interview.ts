import { z } from "zod";

import { generateStructured } from "@/lib/ai";
import type {
  InterviewFinding,
  InterviewQuestion,
  InterviewReport,
  Job,
} from "@/lib/types";

/**
 * Text-based preliminary interview engine.
 *
 * Scope and limits (also surfaced in the UI):
 *  - Only job-related, work-relevant questions are asked.
 *  - Reports contain evidence (direct quotes from the candidate's own answers)
 *    and explicit areas requiring clarification.
 *  - The report is ADVISORY. Employers review the evidence and decide.
 *  - Never used to assess appearance, accent, facial expressions, inferred
 *    personality or any other irrelevant/protected characteristic.
 */

export interface GeneratedQuestion {
  question: string;
  category: string;
}

export function buildInterviewQuestions(
  job: Job,
  candidateName: string,
): GeneratedQuestion[] {
  const skills = job.skills.length ? job.skills : [job.profession];
  const employerWord = "the employer";
  const questions: GeneratedQuestion[] = [
    {
      category: "motivation",
      question: `What interests you about this ${job.title} role in ${job.city}, and what would you hope to contribute in the first few months?`,
    },
    {
      category: "skill",
      question: `${skills[0] ? `The listing asks for ${skills[0]}. ` : ""}Describe a specific situation where you applied it, what you personally did, and the result.`,
    },
  ];
  if (skills[1]) {
    questions.push({
      category: "skill",
      question: `Another requirement is ${skills[1]}. Give an example of your work involving it and what you learned from that experience.`,
    });
  }
  if (skills[2]) {
    questions.push({
      category: "skill",
      question: `How have you used ${skills[2]} in a team setting, and how did you make sure the outcome was reliable?`,
    });
  }
  questions.push({
    category: "experience",
    question:
      job.minExperienceYears > 0
        ? `The role requires around ${job.minExperienceYears} years of experience. Which parts of your background best match that, and where would you need support?`
        : `This is an entry-level role. What have you done so far — study, projects, volunteering or part-time work — that is relevant to it?`,
  });
  questions.push({
    category: "situational",
    question: `In your first week, you are asked to handle an urgent ${job.title.toLowerCase()} task you have not done before. Walk me through exactly what you would do.`,
  });
  questions.push({
    category: "availability",
    question: `Practicalities for ${employerWord}: when could you start, are there notice-period or availability constraints, and do you require ${job.workMode === "remote" ? "remote" : "on-site"} working?`,
  });
  questions.push({
    category: "reflection",
    question: `${candidateName ? `${candidateName}, a` : "A"} final one: what is one area you are actively improving right now, and how are you going about it?`,
  });
  return questions;
}

export interface InterviewPair {
  question: InterviewQuestion;
  answer: string;
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function quoteFor(skill: string, pairs: InterviewPair[]): string | null {
  const needle = skill.toLowerCase();
  for (const { answer } of pairs) {
    if (!answer) continue;
    if (answer.toLowerCase().includes(needle)) {
      const sentence = sentences(answer).find((s) => s.toLowerCase().includes(needle));
      const quote = (sentence ?? answer).trim();
      return quote.length > 220 ? `${quote.slice(0, 217)}…` : quote;
    }
  }
  return null;
}

export interface BuiltReport {
  summary: string;
  strengths: InterviewFinding[];
  gaps: InterviewFinding[];
  recommendation: InterviewReport["recommendation"];
  evidenceCoverage: number;
}

/** Deterministic evidence-based report — always available, no credentials needed. */
export function buildRuleBasedReport(
  job: Job,
  pairs: InterviewPair[],
): BuiltReport {
  const answered = pairs.filter((p) => p.answer.trim().length >= 10);
  const words = answered.reduce((n, p) => n + p.answer.trim().split(/\s+/).length, 0);
  const strengths: InterviewFinding[] = [];
  const gaps: InterviewFinding[] = [];

  for (const skill of job.skills) {
    const quote = quoteFor(skill, pairs);
    if (quote) {
      strengths.push({
        title: `Evidenced: ${skill}`,
        evidence: `“${quote}”`,
        questionId: null,
      });
    } else {
      gaps.push({
        title: `Clarify: ${skill}`,
        evidence: "No answer referenced this requirement — ask for a concrete example.",
        questionId: null,
      });
    }
  }

  for (const pair of pairs) {
    if (pair.answer.trim().length < 10) {
      gaps.push({
        title: "Incomplete answer",
        evidence: `Question: “${pair.question.question}”`,
        questionId: pair.question.id,
      });
    }
  }

  const total = Math.max(job.skills.length, 1);
  const evidenceCoverage = Math.round((strengths.length / total) * 100);

  const recommendation: InterviewReport["recommendation"] =
    answered.length === 0
      ? "not_enough_evidence"
      : evidenceCoverage >= 60
        ? "proceed"
        : evidenceCoverage >= 30
          ? "review"
          : "not_enough_evidence";

  const summary =
    answered.length === 0
      ? "No usable answers were submitted, so there is no evidence to assess. Invite the candidate to complete the interview."
      : `${answered.length} of ${pairs.length} questions answered (${words} words total). ` +
        (strengths.length
          ? `Requirements supported by the candidate's own words: ${strengths
              .slice(0, 3)
              .map((s) => s.title.replace("Evidenced: ", ""))
              .join(", ")}. `
          : "No listed requirement was directly evidenced in the answers. ") +
        (gaps.length
          ? `${gaps.length} item${gaps.length === 1 ? "" : "s"} require clarification before shortlisting. `
          : "All listed requirements were touched on. ") +
        "This summary is advisory — review the quoted evidence before deciding.";

  return { summary, strengths, gaps, recommendation, evidenceCoverage };
}

const AiReportSchema = z.object({
  summary: z.string().min(40).max(900),
  strengths: z
    .array(
      z.object({
        title: z.string().min(3).max(120),
        evidence: z.string().min(10).max(400),
      }),
    )
    .max(8),
  gaps: z
    .array(
      z.object({
        title: z.string().min(3).max(120),
        evidence: z.string().min(10).max(400),
      }),
    )
    .max(8),
  recommendation: z.enum(["proceed", "review", "not_enough_evidence"]),
  evidenceCoverage: z.number().int().min(0).max(100),
});

/**
 * Produces a structured interview report.
 * Uses the LLM when configured; falls back to the deterministic engine so a
 * report is always available. `source` tells the UI which one it got.
 */
export async function generateInterviewReport(
  job: Job,
  pairs: InterviewPair[],
): Promise<{ report: BuiltReport; source: "ai" | "rule-based"; note?: string }> {
  const fallback = buildRuleBasedReport(job, pairs);

  const answeredPairs = pairs.filter((p) => p.answer.trim().length > 0);
  if (answeredPairs.length === 0) return { report: fallback, source: "rule-based" };

  const ai = await generateStructured(
    [
      {
        role: "system",
        content:
          "You produce structured preliminary-interview reports for recruiters. Use ONLY the " +
          "questions and answers provided, plus the job's listed requirements. Evidence MUST be " +
          "a verbatim quote from the candidate's answer (mark it with quotation marks). Report " +
          "missing requirements as gaps — never invent skills, experience or qualifications. " +
          "Do not mention or infer age, gender, ethnicity, disability, appearance, accent, " +
          "speech patterns, personality, religion or any other protected or irrelevant " +
          "characteristic. Keep the tone neutral and factual. Reply with JSON: " +
          "{summary, strengths:[{title,evidence}], gaps:[{title,evidence}], recommendation, evidenceCoverage}. " +
          "recommendation is one of proceed | review | not_enough_evidence; evidenceCoverage is 0-100.",
      },
      {
        role: "user",
        content: JSON.stringify({
          job: {
            title: job.title,
            requirements: job.requirements,
            listedSkills: job.skills,
            experienceYears: job.minExperienceYears,
          },
          qa: pairs.map((p) => ({
            q: p.question.question,
            a: p.answer || "(no answer)",
          })),
          baseline: {
            recommendation: fallback.recommendation,
            evidenceCoverage: fallback.evidenceCoverage,
          },
        }),
      },
    ],
    AiReportSchema,
    { maxTokens: 900 },
  );

  if (!ai.ok) {
    return {
      report: fallback,
      source: "rule-based",
      note:
        ai.source === "unavailable"
          ? "No AI credentials configured — rule-based report generated."
          : `AI generation unavailable (${ai.error}) — rule-based report generated.`,
    };
  }

  return {
    report: {
      summary: ai.data.summary,
      strengths: ai.data.strengths.map((s) => ({
        title: s.title,
        evidence: s.evidence,
        questionId: null,
      })),
      gaps: ai.data.gaps.map((g) => ({
        title: g.title,
        evidence: g.evidence,
        questionId: null,
      })),
      recommendation: ai.data.recommendation,
      evidenceCoverage: ai.data.evidenceCoverage,
    },
    source: "ai",
  };
}

export function reportToStored(
  sessionId: string,
  report: BuiltReport,
  source: "ai" | "rule-based",
): Omit<InterviewReport, "id" | "createdAt"> {
  return {
    sessionId,
    summary: report.summary,
    strengths: report.strengths,
    gaps: report.gaps,
    recommendation: report.recommendation,
    evidenceCoverage: report.evidenceCoverage,
    generatedBy: source,
    advisory: true,
  };
}
