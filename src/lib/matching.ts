import { z } from "zod";

import { generateStructured } from "@/lib/ai";
import { haversineKm } from "@/lib/cities";
import { getProfession } from "@/lib/professions";
import type { CandidateProfile, GeoPoint, Job } from "@/lib/types";

/**
 * Transparent, deterministic job-matching engine.
 *
 * Scoring inputs (all job/profile facts, never protected characteristics):
 *   1. Profession alignment .............. 30
 *   2. Skills overlap .................... 25
 *   3. Experience ....................... 15
 *   4. Location & work-mode fit ......... 15
 *   5. Employment-type preference ....... 10
 *   6. Qualification signal .............. 5
 *
 * The AI (when configured) may only rephrase the explanation; it can never
 * change the score. Missing skills are always reported as missing — nothing is
 * ever claimed on a candidate's behalf.
 */

export const MATCH_WEIGHTS = {
  profession: 30,
  skills: 25,
  experience: 15,
  location: 15,
  employmentType: 10,
  qualifications: 5,
} as const;

export type InsightSource = "ai" | "rule-based";

export interface MatchComponent {
  key: keyof typeof MATCH_WEIGHTS;
  label: string;
  score: number;
  max: number;
  detail: string;
}

export interface MatchResult {
  score: number;
  components: MatchComponent[];
  matchedSkills: string[];
  missingSkills: string[];
  distanceKm: number | null;
  reasons: string[];
  summary: string;
  source: InsightSource;
}

function normaliseSkill(skill: string): string {
  return skill.trim().toLowerCase().replace(/[^\p{L}\p{N}+#. ]/gu, "");
}

export function skillsOverlap(
  profileSkills: string[],
  jobSkills: string[],
): { matched: string[]; missing: string[] } {
  const owned = new Set(profileSkills.map(normaliseSkill));
  const matched: string[] = [];
  const missing: string[] = [];
  for (const skill of jobSkills) {
    if (owned.has(normaliseSkill(skill))) matched.push(skill);
    else missing.push(skill);
  }
  return { matched, missing };
}

export function scoreJob(
  profile: CandidateProfile | null,
  job: Job,
  origin: GeoPoint | null = null,
): MatchResult {
  const components: MatchComponent[] = [];
  const reasons: string[] = [];
  const distanceKm =
    origin != null ? Math.round(haversineKm(origin, job.geo)) : null;

  if (!profile) {
    return {
      score: 0,
      components: [],
      matchedSkills: [],
      missingSkills: job.skills,
      distanceKm,
      reasons: [],
      summary: "Complete your profile to see why this job matches you.",
      source: "rule-based",
    };
  }

  // 1. Profession ---------------------------------------------------------
  const candidateProfession = getProfession(profile.profession);
  const jobProfession = getProfession(job.profession);
  let professionScore = 0;
  let professionDetail = "Different profession";
  if (profile.profession && profile.profession === job.profession) {
    professionScore = MATCH_WEIGHTS.profession;
    professionDetail = `Exact match: ${jobProfession?.label ?? job.profession}`;
    reasons.push(`Your profession (${candidateProfession?.label ?? profile.profession}) matches this role.`);
  } else if (
    candidateProfession &&
    jobProfession &&
    candidateProfession.category === jobProfession.category
  ) {
    professionScore = Math.round(MATCH_WEIGHTS.profession * 0.6);
    professionDetail = `Related field: ${jobProfession.label}`;
    reasons.push(`Same field (${candidateProfession.category}) as your profession.`);
  } else if (jobProfession) {
    professionDetail = `Role is ${jobProfession.label}`;
  }
  components.push({
    key: "profession",
    label: "Profession",
    score: professionScore,
    max: MATCH_WEIGHTS.profession,
    detail: professionDetail,
  });

  // 2. Skills ---------------------------------------------------------------
  const { matched, missing } = skillsOverlap(profile.skills, job.skills);
  const ratio = job.skills.length ? matched.length / job.skills.length : 0.5;
  const skillsScore = Math.round(ratio * MATCH_WEIGHTS.skills);
  components.push({
    key: "skills",
    label: "Skills",
    score: skillsScore,
    max: MATCH_WEIGHTS.skills,
    detail: job.skills.length
      ? `${matched.length} of ${job.skills.length} listed skills`
      : "No specific skills listed",
  });
  if (matched.length) {
    reasons.push(`You already list ${matched.slice(0, 3).join(", ")}.`);
  }

  // 3. Experience -----------------------------------------------------------
  const required = job.minExperienceYears;
  const have = profile.yearsExperience;
  let experienceScore: number;
  let experienceDetail: string;
  if (required <= 0) {
    experienceScore = MATCH_WEIGHTS.experience;
    experienceDetail = "No minimum experience required";
  } else if (have >= required) {
    experienceScore = MATCH_WEIGHTS.experience;
    experienceDetail = `${have} yrs vs ${required} yrs required`;
    reasons.push(`Your ${have} years cover the ${required}-year requirement.`);
  } else if (have >= required - 1) {
    experienceScore = Math.round(MATCH_WEIGHTS.experience * 0.6);
    experienceDetail = `${have} yrs vs ${required} yrs required (close)`;
  } else {
    experienceScore = Math.max(
      0,
      Math.round((have / Math.max(required, 1)) * MATCH_WEIGHTS.experience),
    );
    experienceDetail = `${have} yrs vs ${required} yrs required`;
  }
  components.push({
    key: "experience",
    label: "Experience",
    score: experienceScore,
    max: MATCH_WEIGHTS.experience,
    detail: experienceDetail,
  });

  // 4. Location & work mode -------------------------------------------------
  let locationScore = 0;
  const locationParts: string[] = [];
  const modeFits = profile.workModes.length === 0 || profile.workModes.includes(job.workMode);
  if (modeFits) {
    locationScore += 8;
    locationParts.push(`${job.workMode} fits your work preference`);
  }
  const preferredCities = [profile.currentCity, profile.preferredLocation]
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  const cityMatches = preferredCities.includes(job.city.toLowerCase());
  if (cityMatches) {
    locationScore += 7;
    locationParts.push(`in ${job.city}`);
  } else if (job.workMode === "remote" && modeFits) {
    locationScore += 7;
    locationParts.push("remote");
  } else if (distanceKm != null) {
    if (distanceKm <= 50) locationScore += 5;
    else if (distanceKm <= 250) locationScore += 3;
    locationParts.push(`${distanceKm} km away`);
  }
  locationScore = Math.min(MATCH_WEIGHTS.location, locationScore);
  components.push({
    key: "location",
    label: "Location & mode",
    score: locationScore,
    max: MATCH_WEIGHTS.location,
    detail: locationParts.join(" ") || "No location overlap detected",
  });
  if (locationScore >= 8) {
    reasons.push(`Work mode and location fit your preferences (${job.city}, ${job.workMode}).`);
  }

  // 5. Employment type ------------------------------------------------------
  let typeScore: number;
  if (profile.employmentTypes.length === 0) {
    typeScore = Math.round(MATCH_WEIGHTS.employmentType / 2);
  } else if (profile.employmentTypes.includes(job.employmentType)) {
    typeScore = MATCH_WEIGHTS.employmentType;
  } else {
    typeScore = 0;
  }
  components.push({
    key: "employmentType",
    label: "Employment type",
    score: typeScore,
    max: MATCH_WEIGHTS.employmentType,
    detail: profile.employmentTypes.includes(job.employmentType)
      ? `${job.employmentType.replace("_", "-")} is in your preferences`
      : profile.employmentTypes.length
        ? "Outside your stated preferences"
        : "Not set in your profile",
  });

  // 6. Qualifications -------------------------------------------------------
  const mentionsQualification = job.requirements.some((r) =>
    /qualif|certif|degree|diploma|bachelor|master|graduat/i.test(r),
  );
  const qualificationScore =
    profile.qualifications.length === 0
      ? mentionsQualification
        ? 0
        : Math.round(MATCH_WEIGHTS.qualifications / 2)
      : mentionsQualification
        ? MATCH_WEIGHTS.qualifications
        : Math.round(MATCH_WEIGHTS.qualifications / 2);
  components.push({
    key: "qualifications",
    label: "Qualifications",
    score: qualificationScore,
    max: MATCH_WEIGHTS.qualifications,
    detail:
      profile.qualifications.length === 0
        ? "Add qualifications to strengthen this signal"
        : `${profile.qualifications.length} qualification${profile.qualifications.length === 1 ? "" : "s"} on file`,
  });

  const score = Math.max(
    0,
    Math.min(100, components.reduce((sum, c) => sum + c.score, 0)),
  );

  const gapNote = missing.length
    ? `Not yet evidenced: ${missing.join(", ")}`
    : job.skills.length
      ? "You list every required skill"
      : "";

  const summary = buildRuleBasedSummary({ score, reasons, missing, job, gapNote });

  return {
    score,
    components,
    matchedSkills: matched,
    missingSkills: missing,
    distanceKm,
    reasons,
    summary,
    source: "rule-based",
  };
}

function buildRuleBasedSummary(input: {
  score: number;
  reasons: string[];
  missing: string[];
  job: Job;
  gapNote: string;
}): string {
  const { score, reasons, missing, job, gapNote } = input;
  const head =
    score >= 75
      ? "Strong match."
      : score >= 50
        ? "Good match with a few gaps."
        : score >= 30
          ? "Partial match — worth a look."
          : "Limited match based on your current profile.";
  const body = reasons.slice(0, 3).join(" ");
  const gaps = missing.length
    ? ` ${missing.length} listed skill${missing.length === 1 ? "" : "s"} not yet on your profile: ${missing.join(", ")}.`
    : "";
  return `${head} ${body}${body ? " " : ""}for ${job.title} in ${job.city}.${gaps}${
    gapNote && !missing.length ? " " + gapNote : ""
  }`;
}

// ---------------------------------------------------------------------------
// Optional AI explanation layer
// ---------------------------------------------------------------------------

const AiSummarySchema = z.object({
  summary: z.string().min(20).max(600),
  reasons: z.array(z.string()).max(5),
});

/**
 * Returns a match explanation. The score is always deterministic; the AI only
 * rewrites the prose when credentials are configured and the call succeeds.
 */
export async function explainMatch(
  profile: CandidateProfile | null,
  job: Job,
  origin: GeoPoint | null = null,
): Promise<MatchResult> {
  const result = scoreJob(profile, job, origin);
  if (!profile || result.score === 0) return result;

  const ai = await generateStructured(
    [
      {
        role: "system",
        content:
          "You explain job-match results for a recruitment platform. Use ONLY the JSON facts " +
          "provided. Never invent skills, experience, qualifications or achievements. Never " +
          "mention or infer age, gender, ethnicity, disability, appearance, accent, religion, " +
          "marital status or any other protected characteristic. Write two sentences, then up " +
          "to 4 short bullet-style reasons. Reply with JSON {summary, reasons}.",
      },
      {
        role: "user",
        content: JSON.stringify({
          job: { title: job.title, city: job.city, profession: job.profession, workMode: job.workMode },
          score: result.score,
          components: result.components,
          matchedSkills: result.matchedSkills,
          missingSkills: result.missingSkills,
        }),
      },
    ],
    AiSummarySchema,
    { maxTokens: 400 },
  );

  if (!ai.ok) return result;
  return {
    ...result,
    summary: ai.data.summary,
    reasons: ai.data.reasons,
    source: "ai",
  };
}

export interface RankedJob {
  job: Job;
  match: MatchResult;
}

/** Ranks jobs by match score (descending) for a candidate profile. */
export function rankJobs(
  profile: CandidateProfile | null,
  jobs: Job[],
  origin: GeoPoint | null = null,
): RankedJob[] {
  return jobs
    .map((job) => ({ job, match: scoreJob(profile, job, origin) }))
    .sort((a, b) => b.match.score - a.match.score);
}
