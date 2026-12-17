import type { CareerTask, CandidateProfile, Job } from "@/lib/types";
import type { MatchResult } from "@/lib/matching";

/**
 * Career development suggestions.
 *
 * Rule-based and evidence-safe:
 *  - A skill is only ever "suggested" — never marked as mastered.
 *  - A task can only be completed when the candidate records concrete evidence.
 */

export interface CareerSuggestion {
  skill: string;
  targetRole: string;
  targetCity: string;
  activity: string;
  rationale: string;
}

const ACTIVITY_TEMPLATES = [
  (skill: string) => `Complete a focused short course in ${skill} (20–30 hours) and add the certificate to your profile.`,
  (skill: string) => `Build one small portfolio project that uses ${skill}, then write up what you produced.`,
  (skill: string) => `Practise ${skill} weekly with real exercises and note the results in your profile.`,
  (skill: string) => `Shadow or pair with someone using ${skill} at work and record what you learned.`,
];

/**
 * Derives learning suggestions from the candidate's top matching roles.
 * Existing tasks (any status) are excluded so nothing is duplicated.
 */
export function suggestCareerTasks(
  profile: CandidateProfile | null,
  ranked: Array<{ job: Job; match: MatchResult }>,
  existing: CareerTask[],
): CareerSuggestion[] {
  if (!profile) return [];
  const owned = new Set(existing.map((t) => `${t.skill}::${t.targetRole}`.toLowerCase()));
  const profileSkills = new Set(profile.skills.map((s) => s.trim().toLowerCase()));

  const suggestions: CareerSuggestion[] = [];
  const seen = new Set<string>();

  for (const { job, match } of ranked.slice(0, 8)) {
    if (match.score < 25) break;
    for (const skill of match.missingSkills) {
      const key = `${skill}::${job.title}`.toLowerCase();
      if (owned.has(key) || seen.has(key)) continue;
      if (profileSkills.has(skill.trim().toLowerCase())) continue;
      seen.add(key);
      const template = ACTIVITY_TEMPLATES[suggestions.length % ACTIVITY_TEMPLATES.length]!;
      suggestions.push({
        skill,
        targetRole: job.title,
        targetCity: job.city,
        activity: template(skill),
        rationale:
          `${skill} appears in ${job.title} listings (for example in ${job.city}) that otherwise ` +
          `match you at ${match.score}%. You have not listed it on your profile yet.`,
      });
      if (suggestions.length >= 6) return suggestions;
    }
  }
  return suggestions;
}

export const COMPLETION_EVIDENCE_MIN_LENGTH = 12;
