/**
 * Profession catalogue: 35 categories across healthcare, technology, education,
 * engineering, business, creative work, skilled trades and other industries.
 *
 * Every profession has:
 *  - `color`:  marker colour (validated to be distinct in tests)
 *  - `code`:   2–3 letter label printed inside the marker (non-colour indicator)
 *  - `icon`:   emoji used in the legend, list view and filters
 */

export interface Profession {
  id: string;
  label: string;
  category: ProfessionCategory;
  color: string;
  /** Text colour that reads well on `color` (used inside markers). */
  onColor: string;
  code: string;
  icon: string;
}

export type ProfessionCategory =
  | "Healthcare"
  | "Technology"
  | "Education"
  | "Engineering"
  | "Business"
  | "Creative"
  | "Skilled trades"
  | "Other";

export const PROFESSION_CATEGORIES: ProfessionCategory[] = [
  "Healthcare",
  "Technology",
  "Education",
  "Engineering",
  "Business",
  "Creative",
  "Skilled trades",
  "Other",
];

export const PROFESSIONS: Profession[] = [
  // --- Healthcare ---------------------------------------------------------
  { id: "doctor", label: "Doctor", category: "Healthcare", color: "#D6493F", onColor: "#FFFFFF", code: "DR", icon: "🩺" },
  { id: "nurse", label: "Nurse", category: "Healthcare", color: "#2F8F5B", onColor: "#FFFFFF", code: "NU", icon: "🩹" },
  { id: "pharmacist", label: "Pharmacist", category: "Healthcare", color: "#2563EB", onColor: "#FFFFFF", code: "PH", icon: "💊" },
  { id: "physiotherapist", label: "Physiotherapist", category: "Healthcare", color: "#7C3AED", onColor: "#FFFFFF", code: "PT", icon: "🏃" },
  { id: "dentist", label: "Dentist", category: "Healthcare", color: "#0D9488", onColor: "#FFFFFF", code: "DE", icon: "🦷" },
  { id: "lab_technician", label: "Laboratory Technician", category: "Healthcare", color: "#64748B", onColor: "#FFFFFF", code: "LT", icon: "🔬" },
  { id: "healthcare_assistant", label: "Healthcare Assistant", category: "Healthcare", color: "#BE5B8E", onColor: "#FFFFFF", code: "HA", icon: "🤝" },

  // --- Technology ---------------------------------------------------------
  { id: "software_developer", label: "Software Developer", category: "Technology", color: "#1E3A8A", onColor: "#FFFFFF", code: "SD", icon: "💻" },
  { id: "data_analyst", label: "Data Analyst", category: "Technology", color: "#52661E", onColor: "#FFFFFF", code: "DA", icon: "📊" },
  { id: "it_support", label: "IT Support Specialist", category: "Technology", color: "#7B6420", onColor: "#FFFFFF", code: "IT", icon: "🖥️" },
  { id: "cybersecurity_analyst", label: "Cybersecurity Analyst", category: "Technology", color: "#374151", onColor: "#FFFFFF", code: "CY", icon: "🛡️" },

  // --- Education ----------------------------------------------------------
  { id: "teacher", label: "Teacher", category: "Education", color: "#C9A227", onColor: "#2B2620", code: "TE", icon: "📚" },
  { id: "lecturer", label: "Lecturer", category: "Education", color: "#8E7512", onColor: "#FFFFFF", code: "LE", icon: "🎓" },
  { id: "teaching_assistant", label: "Teaching Assistant", category: "Education", color: "#E9D489", onColor: "#3A3226", code: "TA", icon: "✏️" },

  // --- Engineering --------------------------------------------------------
  { id: "civil_engineer", label: "Civil Engineer", category: "Engineering", color: "#E07A24", onColor: "#2B2620", code: "CE", icon: "🏗️" },
  { id: "electrical_engineer", label: "Electrical Engineer", category: "Engineering", color: "#A8500F", onColor: "#FFFFFF", code: "EE", icon: "⚡" },
  { id: "mechanical_engineer", label: "Mechanical Engineer", category: "Engineering", color: "#F0A94F", onColor: "#2B2620", code: "ME", icon: "⚙️" },

  // --- Business -----------------------------------------------------------
  { id: "accountant", label: "Accountant", category: "Business", color: "#3E5C76", onColor: "#FFFFFF", code: "AC", icon: "🧾" },
  { id: "sales_executive", label: "Sales Professional", category: "Business", color: "#E2604A", onColor: "#2B2620", code: "SA", icon: "📈" },
  { id: "marketing_specialist", label: "Marketing Specialist", category: "Business", color: "#8B2FA0", onColor: "#FFFFFF", code: "MK", icon: "📣" },
  { id: "hr_specialist", label: "HR Specialist", category: "Business", color: "#4E7D3A", onColor: "#FFFFFF", code: "HR", icon: "👥" },
  { id: "project_manager", label: "Project Manager", category: "Business", color: "#7A5230", onColor: "#FFFFFF", code: "PM", icon: "🗂️" },

  // --- Creative -----------------------------------------------------------
  { id: "designer", label: "Designer", category: "Creative", color: "#D6336C", onColor: "#FFFFFF", code: "DS", icon: "🎨" },
  { id: "content_writer", label: "Content Writer", category: "Creative", color: "#2C5F7C", onColor: "#FFFFFF", code: "CW", icon: "✍️" },
  { id: "video_editor", label: "Video Editor", category: "Creative", color: "#6D4C9F", onColor: "#FFFFFF", code: "VE", icon: "🎬" },
  { id: "photographer", label: "Photographer", category: "Creative", color: "#C96A02", onColor: "#FFFFFF", code: "PIC", icon: "📷" },

  // --- Skilled trades -----------------------------------------------------
  { id: "electrician", label: "Electrician", category: "Skilled trades", color: "#CA8A04", onColor: "#2B2620", code: "EL", icon: "🔌" },
  { id: "plumber", label: "Plumber", category: "Skilled trades", color: "#1D7FA8", onColor: "#FFFFFF", code: "PL", icon: "🚰" },
  { id: "carpenter", label: "Carpenter", category: "Skilled trades", color: "#A16207", onColor: "#FFFFFF", code: "CP", icon: "🪚" },
  { id: "mechanic", label: "Mechanic", category: "Skilled trades", color: "#4D5B66", onColor: "#FFFFFF", code: "MC", icon: "🔧" },

  // --- Other industries ---------------------------------------------------
  { id: "chef", label: "Chef", category: "Other", color: "#C2410C", onColor: "#FFFFFF", code: "CH", icon: "🍳" },
  { id: "logistics_coordinator", label: "Logistics Coordinator", category: "Other", color: "#0E7490", onColor: "#FFFFFF", code: "LG", icon: "🚚" },
  { id: "security_officer", label: "Security Officer", category: "Other", color: "#1F2937", onColor: "#FFFFFF", code: "SC", icon: "🔐" },
  { id: "freelancer", label: "Freelancer", category: "Other", color: "#059669", onColor: "#FFFFFF", code: "FL", icon: "🌐" },
  { id: "consultant", label: "Consultant", category: "Other", color: "#2F4858", onColor: "#FFFFFF", code: "CO", icon: "💡" },
];

const BY_ID = new Map(PROFESSIONS.map((p) => [p.id, p]));

export function getProfession(id: string): Profession | null {
  return BY_ID.get(id) ?? null;
}

export function professionLabel(id: string): string {
  return BY_ID.get(id)?.label ?? id;
}

export function professionColor(id: string): string {
  return BY_ID.get(id)?.color ?? "#6B6257";
}

export function professionCode(id: string): string {
  return BY_ID.get(id)?.code ?? "•";
}

export const PROFESSION_IDS = PROFESSIONS.map((p) => p.id);
