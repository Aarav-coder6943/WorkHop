import type {
  ApplicationStatus,
  EmploymentType,
  ExperienceLevel,
  WorkMode,
} from "@/lib/types";

export function formatSalaryRange(
  min: number | null,
  max: number | null,
  currency: string,
  period: "year" | "month",
): string | null {
  if (min == null && max == null) return null;
  const fmt = (n: number) => {
    const formatted = new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 0,
    }).format(n);
    return `${currencySymbol(currency)}${formatted}`;
  };
  const per = period === "year" ? "/ yr" : "/ mo";
  if (min != null && max != null) return `${fmt(min)} – ${fmt(max)} ${per}`;
  if (min != null) return `From ${fmt(min)} ${per}`;
  return `Up to ${fmt(max!)} ${per}`;
}

export function currencySymbol(code: string): string {
  switch (code) {
    case "INR":
      return "₹";
    case "USD":
      return "$";
    case "EUR":
      return "€";
    case "GBP":
      return "£";
    default:
      return `${code} `;
  }
}

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  entry: "Entry level",
  junior: "Junior",
  mid: "Mid level",
  senior: "Senior",
  lead: "Lead / Principal",
  executive: "Executive",
};

export const EXPERIENCE_ORDER: ExperienceLevel[] = [
  "entry",
  "junior",
  "mid",
  "senior",
  "lead",
  "executive",
];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  internship: "Internship",
  freelance: "Freelance",
};

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
};

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  submitted: "Submitted",
  under_review: "Under review",
  interview_invited: "Interview invited",
  interview_completed: "Interview completed",
  shortlisted: "Shortlisted",
  offer_made: "Offer made",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

/** Status badge tones — paired with text labels (colour is never the only cue). */
export const APPLICATION_STATUS_TONES: Record<ApplicationStatus, string> = {
  submitted: "bg-[#EDE7DA] text-[#5E564C] ring-[#D8CCBA]",
  under_review: "bg-[#E7EDF5] text-[#33506F] ring-[#C9D6E6]",
  interview_invited: "bg-[#EDE8F7] text-[#543A9B] ring-[#D3C8EE]",
  interview_completed: "bg-[#E4F1EC] text-[#26664F] ring-[#C1DFD3]",
  shortlisted: "bg-[#F6EFDD] text-[#7A5A12] ring-[#E4D5B0]",
  offer_made: "bg-[#E1F0E4] text-[#2C6A3F] ring-[#BFDCC7]",
  rejected: "bg-[#F7E7E4] text-[#8C3B31] ring-[#EACBC5]",
  withdrawn: "bg-[#ECE9E4] text-[#6F675D] ring-[#D9D3CA]",
};

/** Statuses a candidate is allowed to withdraw from. */
export const WITHDRAWABLE_STATUSES: ApplicationStatus[] = [
  "submitted",
  "under_review",
  "interview_invited",
  "shortlisted",
];

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return formatDate(iso);
}

export function pluralize(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
