import { findCityById } from "@/lib/cities";
import type { WorkHopStore } from "@/lib/db/store";
import {
  APPLICATION_STATUS_LABELS,
  EXPERIENCE_LABELS,
  WORK_MODE_LABELS,
} from "@/lib/format";
import {
  buildInterviewQuestions,
  buildRuleBasedReport,
  reportToStored,
  type InterviewPair,
} from "@/lib/interview";
import { scoreJob } from "@/lib/matching";
import { hashPassword } from "@/lib/password";
import { professionLabel } from "@/lib/professions";
import type {
  Application,
  ApplicationStatus,
  CandidateProfile,
  CareerTaskStatus,
  EmploymentType,
  ExperienceLevel,
  InterviewQuestion,
  Job,
  WorkMode,
} from "@/lib/types";

/**
 * Development/demo seed data.
 *
 * EVERY listing created here is flagged `is_sample = true` and is rendered with
 * a visible "Sample listing" badge in the UI, so sample vacancies are never
 * presented as genuine live recruitment data. Real vacancies are only created
 * by employer accounts through the application itself.
 *
 * The demo is built around the CMC Hospital area of Ludhiana, Punjab: the map
 * opens on that hub and the densest cluster of sample vacancies sits there,
 * with nearby Punjab cities (Jalandhar, Hoshiarpur, Patiala, Chandigarh,
 * Mohali, Amritsar) within a short zoom. Applications, interviews,
 * conversations, notifications and career tasks are seeded on top so a judge
 * can log in and immediately see a full hiring pipeline.
 *
 * Demo accounts (development/demo mode only, shown on the login screen):
 *   candidate: priya@workhop.dev / Demo#12345   (plus six more applicants below)
 *   employer:  ravi@workhop.dev  / Demo#12345   (owns every sample company)
 */

interface SeedCompany {
  key: string;
  name: string;
  industry: string;
  size: string;
  cityId: string;
  website: string;
  description: string;
}

const COMPANIES: SeedCompany[] = [
  {
    key: "meridian",
    name: "Meridian Health Group",
    industry: "Healthcare",
    size: "500–1,000",
    cityId: "bengaluru-in",
    website: "https://meridian-health.example",
    description:
      "A multi-specialty hospital network running community clinics and tertiary care centres across India.",
  },
  {
    key: "northwind",
    name: "Northwind Labs",
    industry: "Technology",
    size: "200–500",
    cityId: "bengaluru-in",
    website: "https://northwind-labs.example",
    description:
      "A product engineering studio building data and workflow tools for regulated industries.",
  },
  {
    key: "sunrise",
    name: "Sunrise Schools Trust",
    industry: "Education",
    size: "1,000+",
    cityId: "delhi-in",
    website: "https://sunrise-schools.example",
    description:
      "A trust running K–12 schools and teacher-training programmes across northern India.",
  },
  {
    key: "arcline",
    name: "Arcline Engineering",
    industry: "Engineering",
    size: "500–1,000",
    cityId: "pune-in",
    website: "https://arcline-eng.example",
    description:
      "Infrastructure and industrial engineering delivery — civil, electrical and mechanical packages.",
  },
  {
    key: "ledger",
    name: "Ledger & Co. Advisory",
    industry: "Financial services",
    size: "100–500",
    cityId: "mumbai-in",
    website: "https://ledger-co.example",
    description:
      "Audit, tax and finance transformation advisory for mid-market businesses and family offices.",
  },
  {
    key: "studiokite",
    name: "Studio Kite",
    industry: "Creative & media",
    size: "10–50",
    cityId: "mumbai-in",
    website: "https://studiokite.example",
    description:
      "A design and content studio working with consumer brands on identity, campaigns and video.",
  },
  {
    key: "trident",
    name: "Trident Facilities",
    industry: "Facilities management",
    size: "1,000+",
    cityId: "hyderabad-in",
    website: "https://trident-facilities.example",
    description:
      "Building maintenance, MEP services and site operations for commercial and residential campuses.",
  },
  {
    key: "harborline",
    name: "Harborline Logistics",
    industry: "Logistics & supply chain",
    size: "500–1,000",
    cityId: "kolkata-in",
    website: "https://harborline.example",
    description: "Regional freight, warehousing and last-mile distribution operations.",
  },
  {
    key: "saffron",
    name: "Saffron Table Group",
    industry: "Hospitality",
    size: "50–200",
    cityId: "mumbai-in",
    website: "https://saffron-table.example",
    description: "A restaurant group running neighbourhood kitchens and a central production facility.",
  },
  // --- Punjab demo cluster (the Ludhiana hub) --------------------------
  {
    key: "sutlej",
    name: "Sutlej Valley Hospital",
    industry: "Healthcare",
    size: "200–500",
    cityId: "ludhiana-in",
    website: "https://sutlejvalley.example",
    description:
      "A 260-bed multispecialty hospital serving Ludhiana and the surrounding belt of Punjab towns.",
  },
  {
    key: "bicycleworks",
    name: "Legacy Cycle Works",
    industry: "Manufacturing",
    size: "500–1,000",
    cityId: "ludhiana-in",
    website: "https://legacycycleworks.example",
    description:
      "Designer and manufacturer of bicycle frames, components and accessories for domestic and export brands.",
  },
  {
    key: "hosiery",
    name: "Phoenix Hosiery Mills",
    industry: "Textiles",
    size: "1,000+",
    cityId: "ludhiana-in",
    website: "https://phoenixhosiery.example",
    description:
      "Knitwear manufacturing and export house producing knit tops, innerwear and private-label apparel.",
  },
  {
    key: "doab",
    name: "Doab Agri Systems",
    industry: "Agriculture & machinery",
    size: "100–500",
    cityId: "ludhiana-in",
    website: "https://doabagri.example",
    description:
      "Builds and distributes tractor implements, rotavators and irrigation systems to Punjab's farming belt.",
  },
  {
    key: "ravischools",
    name: "Ravi Valley Schools",
    industry: "Education",
    size: "200–500",
    cityId: "ludhiana-in",
    website: "https://ravivalleyschools.example",
    description:
      "A small group of CBSE schools across Ludhiana with a focus on science and mathematics teaching.",
  },
  {
    key: "bazaar",
    name: "Bazaar & Co Retail",
    industry: "Retail",
    size: "500–1,000",
    cityId: "ludhiana-in",
    website: "https://bazaarandco.example",
    description:
      "Fashion and lifestyle retail running a flagship store and neighbourhood outlets across Ludhiana.",
  },
  {
    key: "doabfoods",
    name: "Doab Foods",
    industry: "Food & beverage",
    size: "200–500",
    cityId: "jalandhar-in",
    website: "https://doabfoods.example",
    description:
      "Bakery and packaged-food manufacturer supplying retail and route-sales networks across northern India.",
  },
  {
    key: "heritage",
    name: "Heritage Trails Hospitality",
    industry: "Hospitality",
    size: "50–200",
    cityId: "amritsar-in",
    website: "https://heritagetrails.example",
    description:
      "Heritage hotels and guided walking experiences around Amritsar's old city and the Golden Temple belt.",
  },
];

interface SeedJob {
  company: string;
  title: string;
  profession: string;
  cityId: string;
  type: EmploymentType;
  mode: WorkMode;
  level: ExperienceLevel;
  yrs: number;
  sal?: [number, number];
  skills: string[];
  summary: string;
  interview?: boolean;
  openings?: number;
}

const JOBS: SeedJob[] = [
  // Healthcare — Meridian Health Group
  { company: "meridian", title: "Consultant Physician", profession: "doctor", cityId: "bengaluru-in", type: "full_time", mode: "onsite", level: "senior", yrs: 8, sal: [2400000, 3200000], skills: ["Internal medicine", "Diagnostics", "Patient consultation", "Clinical documentation"], summary: "Lead outpatient consultations and care coordination for a busy multi-specialty centre." },
  { company: "meridian", title: "Registered Nurse — Med-Surg Ward", profession: "nurse", cityId: "mumbai-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [700000, 950000], skills: ["Patient care", "Vital monitoring", "Medication administration", "Wound care"], summary: "Deliver evidence-based nursing care on a 40-bed medical–surgical ward." },
  { company: "meridian", title: "ICU Staff Nurse", profession: "nurse", cityId: "bengaluru-in", type: "full_time", mode: "onsite", level: "mid", yrs: 2, sal: [650000, 850000], skills: ["Critical care", "Ventilator management", "Patient monitoring", "Triage"], summary: "Support intensive care admissions with skilled monitoring and documentation." },
  { company: "meridian", title: "Clinical Pharmacist", profession: "pharmacist", cityId: "delhi-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [800000, 1100000], skills: ["Pharmacology", "Dispensing", "Drug interaction review", "Patient counselling"], summary: "Run ward-based medication review and outpatient dispensing with clinical oversight." },
  { company: "meridian", title: "Physiotherapist — Rehab Unit", profession: "physiotherapist", cityId: "hyderabad-in", type: "full_time", mode: "hybrid", level: "mid", yrs: 2, sal: [550000, 750000], skills: ["Rehabilitation", "Manual therapy", "Exercise prescription", "Post-surgical recovery"], summary: "Plan and deliver rehabilitation programmes for post-surgical and neurological patients." },
  { company: "meridian", title: "Associate Dentist", profession: "dentist", cityId: "pune-in", type: "contract", mode: "onsite", level: "junior", yrs: 1, sal: [700000, 1000000], skills: ["Restorative dentistry", "Root canal treatment", "Patient consultation", "Sterilisation"], summary: "Provide restorative and preventive dental treatment in a four-chair community clinic." },
  { company: "meridian", title: "Medical Laboratory Technician", profession: "lab_technician", cityId: "chennai-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [350000, 500000], skills: ["Sample processing", "Microbiology", "Equipment calibration", "Quality control"], summary: "Process haematology and biochemistry samples with strict quality control discipline." },
  { company: "meridian", title: "Healthcare Assistant — Community Clinic", profession: "healthcare_assistant", cityId: "kochi-in", type: "part_time", mode: "onsite", level: "entry", yrs: 0, sal: [250000, 350000], skills: ["Patient support", "Mobility assistance", "Vitals recording", "Hygiene care"], summary: "Support nurses and clinicians with daily patient care in a community setting." },

  // Technology — Northwind Labs
  { company: "northwind", title: "Senior Software Developer", profession: "software_developer", cityId: "bengaluru-in", type: "full_time", mode: "hybrid", level: "senior", yrs: 6, sal: [3000000, 4200000], skills: ["TypeScript", "React", "Node.js", "PostgreSQL", "System design"], summary: "Own features end-to-end across a TypeScript product platform used by compliance teams." },
  { company: "northwind", title: "Frontend Engineer", profession: "software_developer", cityId: "pune-in", type: "full_time", mode: "hybrid", level: "mid", yrs: 3, sal: [1800000, 2600000], skills: ["React", "TypeScript", "CSS", "Accessibility", "Testing"], summary: "Build accessible, well-tested interfaces for a data-heavy web application." },
  { company: "northwind", title: "Backend Engineer (Go)", profession: "software_developer", cityId: "singapore-remote", type: "full_time", mode: "remote", level: "mid", yrs: 4, sal: [2200000, 3000000], skills: ["Go", "REST APIs", "PostgreSQL", "Docker", "Messaging"], summary: "Design and operate services behind a high-volume event pipeline — fully remote." },
  { company: "northwind", title: "Junior Data Analyst", profession: "data_analyst", cityId: "hyderabad-in", type: "full_time", mode: "hybrid", level: "junior", yrs: 1, sal: [900000, 1400000], skills: ["SQL", "Python", "Dashboards", "Statistical analysis", "Excel"], summary: "Turn product and operations data into clear reporting for delivery teams." },
  { company: "northwind", title: "Senior Data Analyst", profession: "data_analyst", cityId: "bengaluru-in", type: "full_time", mode: "onsite", level: "senior", yrs: 5, sal: [2000000, 2800000], skills: ["SQL", "Python", "Experimentation", "Data modelling", "Stakeholder reporting"], summary: "Lead experimentation and modelling work for a product analytics function." },
  { company: "northwind", title: "IT Support Specialist", profession: "it_support", cityId: "delhi-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [400000, 600000], skills: ["Helpdesk", "Windows administration", "Networking basics", "Ticketing"], summary: "Keep a 300-seat office running: onboarding, devices, accounts and first-line support." },
  { company: "northwind", title: "Cybersecurity Analyst", profession: "cybersecurity_analyst", cityId: "pune-in", type: "full_time", mode: "hybrid", level: "mid", yrs: 3, sal: [1800000, 2500000], skills: ["SIEM", "Incident response", "Vulnerability assessment", "Network security"], summary: "Monitor, triage and respond to security events across cloud and on-prem estates." },
  { company: "northwind", title: "Software Engineering Intern", profession: "software_developer", cityId: "bengaluru-in", type: "internship", mode: "onsite", level: "entry", yrs: 0, sal: [250000, 400000], skills: ["JavaScript", "Git", "React", "Problem solving"], summary: "A 6-month paid internship shipping real features with mentor support." },
  { company: "northwind", title: "Product Designer (UI/UX)", profession: "designer", cityId: "singapore-remote", type: "freelance", mode: "remote", level: "mid", yrs: 2, skills: ["Figma", "Wireframing", "Design systems", "Usability testing"], summary: "A 3-month freelance engagement to redesign an onboarding flow — remote, deliverable-based." },

  // Education — Sunrise Schools Trust
  { company: "sunrise", title: "Mathematics Teacher (Classes 9–12)", profession: "teacher", cityId: "delhi-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [600000, 850000], skills: ["Curriculum delivery", "Lesson planning", "Assessment", "Classroom management"], summary: "Teach senior secondary mathematics and mentor students through board examinations." },
  { company: "sunrise", title: "Science Teacher (Middle School)", profession: "teacher", cityId: "chandigarh-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [450000, 650000], skills: ["Physics", "Practical demonstrations", "Lesson planning", "Student assessment"], summary: "Make science practical and engaging for classes 6–8 with hands-on experiments." },
  { company: "sunrise", title: "English Lecturer", profession: "lecturer", cityId: "jaipur-in", type: "full_time", mode: "onsite", level: "senior", yrs: 6, sal: [800000, 1100000], skills: ["Literature", "Academic writing", "Research", "Seminar delivery"], summary: "Teach undergraduate literature and supervise student research projects." },
  { company: "sunrise", title: "Teaching Assistant — Primary Years", profession: "teaching_assistant", cityId: "delhi-in", type: "part_time", mode: "onsite", level: "entry", yrs: 0, sal: [300000, 420000], skills: ["Classroom support", "Material preparation", "Student monitoring", "Reading support"], summary: "Work alongside class teachers to support young learners through the school day." },
  { company: "sunrise", title: "Freelance Science Tutor (Online)", profession: "teacher", cityId: "singapore-remote", type: "freelance", mode: "remote", level: "mid", yrs: 2, skills: ["Online teaching", "Lesson planning", "Physics", "Chemistry"], summary: "Weekly online tutoring slots for exam-prep cohorts — flexible, remote scheduling." },

  // Engineering — Arcline Engineering
  { company: "arcline", title: "Civil Engineer — Site Operations", profession: "civil_engineer", cityId: "pune-in", type: "full_time", mode: "onsite", level: "mid", yrs: 4, sal: [900000, 1300000], skills: ["Site supervision", "AutoCAD", "Quantity surveying", "Structural drawings"], summary: "Supervise day-to-day site execution for a commercial township project." },
  { company: "arcline", title: "Electrical Engineer — Distribution", profession: "electrical_engineer", cityId: "chennai-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [850000, 1200000], skills: ["Distribution systems", "PLC", "Load calculation", "Electrical safety"], summary: "Design and commission LT/HT distribution for industrial clients." },
  { company: "arcline", title: "Mechanical Engineer — Manufacturing", profession: "mechanical_engineer", cityId: "ahmedabad-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [600000, 850000], skills: ["SolidWorks", "Manufacturing processes", "GD&T", "Preventive maintenance"], summary: "Support process improvement and maintenance on an assembly line." },
  { company: "arcline", title: "Senior Site Engineer (Civil)", profession: "civil_engineer", cityId: "mumbai-in", type: "full_time", mode: "onsite", level: "senior", yrs: 8, sal: [1600000, 2200000], skills: ["Project scheduling", "QA/QC", "Client coordination", "Budgeting"], summary: "Run site execution, quality and client coordination for a high-rise project." },
  { company: "arcline", title: "Project Manager — Infrastructure", profession: "project_manager", cityId: "bengaluru-in", type: "full_time", mode: "hybrid", level: "lead", yrs: 8, sal: [2500000, 3400000], skills: ["Stakeholder management", "Planning", "Risk management", "Agile delivery"], summary: "Own schedule, budget and risk across a portfolio of infrastructure packages." },

  // Business — Ledger & Co. Advisory
  { company: "ledger", title: "Chartered Accountant", profession: "accountant", cityId: "mumbai-in", type: "full_time", mode: "hybrid", level: "mid", yrs: 4, sal: [1400000, 2000000], skills: ["Financial reporting", "Taxation", "Auditing", "Tally"], summary: "Lead statutory audit and reporting engagements for mid-market clients." },
  { company: "ledger", title: "Tax Associate", profession: "accountant", cityId: "delhi-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [500000, 750000], skills: ["GST", "Income tax filing", "Compliance", "Excel"], summary: "Prepare returns and compliance packs for a portfolio of growing businesses." },
  { company: "ledger", title: "Sales Executive — SME Accounts", profession: "sales_executive", cityId: "hyderabad-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [500000, 900000], skills: ["Lead generation", "CRM", "Client presentation", "Negotiation"], summary: "Build and close a pipeline of SME advisory engagements with on-target incentive." },
  { company: "ledger", title: "Digital Marketing Specialist", profession: "marketing_specialist", cityId: "singapore-remote", type: "full_time", mode: "remote", level: "mid", yrs: 3, sal: [900000, 1400000], skills: ["SEO", "Paid campaigns", "Analytics", "Content strategy"], summary: "Own acquisition channels for a B2B advisory brand — remote-first team." },
  { company: "ledger", title: "HR Business Partner", profession: "hr_specialist", cityId: "pune-in", type: "full_time", mode: "hybrid", level: "senior", yrs: 6, sal: [1600000, 2200000], skills: ["Employee relations", "Recruitment", "Performance management", "Labour law"], summary: "Partner with delivery leaders on people decisions for a 400-person practice." },
  { company: "ledger", title: "Contract Recruiter (6 months)", profession: "hr_specialist", cityId: "singapore-remote", type: "contract", mode: "remote", level: "mid", yrs: 3, sal: [700000, 1000000], skills: ["Sourcing", "Interview coordination", "ATS", "Stakeholder updates"], summary: "A fixed-term remote hiring support role covering volume recruitment drives." },

  // Creative — Studio Kite
  { company: "studiokite", title: "Graphic Designer", profession: "designer", cityId: "mumbai-in", type: "full_time", mode: "hybrid", level: "junior", yrs: 1, sal: [550000, 800000], skills: ["Adobe Illustrator", "Branding", "Layout design", "Typography"], summary: "Produce identity, packaging and campaign assets for consumer brand clients." },
  { company: "studiokite", title: "Content Writer — Brand & SEO", profession: "content_writer", cityId: "singapore-remote", type: "full_time", mode: "remote", level: "mid", yrs: 2, sal: [600000, 900000], skills: ["Copywriting", "SEO writing", "Editing", "Research"], summary: "Write long-form and campaign copy for a distributed content team." },
  { company: "studiokite", title: "Video Editor", profession: "video_editor", cityId: "mumbai-in", type: "contract", mode: "onsite", level: "mid", yrs: 2, sal: [500000, 800000], skills: ["Premiere Pro", "Colour grading", "Motion graphics", "Storyboarding"], summary: "Edit short-form and brand films for a rolling 6-month production slate." },
  { company: "studiokite", title: "Product Photographer (Freelance)", profession: "photographer", cityId: "bengaluru-in", type: "freelance", mode: "onsite", level: "mid", yrs: 2, skills: ["Lighting", "Product styling", "Retouching", "Studio workflow"], summary: "Catalogue and campaign product shoots on a per-day freelance basis." },

  // Skilled trades — Trident Facilities
  { company: "trident", title: "Licensed Electrician", profession: "electrician", cityId: "hyderabad-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [450000, 650000], skills: ["Wiring", "Panel installation", "Fault finding", "Safety compliance"], summary: "Maintain and upgrade electrical installations across a commercial campus." },
  { company: "trident", title: "Plumber — Building Services", profession: "plumber", cityId: "bengaluru-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [350000, 520000], skills: ["Pipe fitting", "Leak repair", "Sanitary installation", "Preventive maintenance"], summary: "Planned and reactive plumbing works across residential and office blocks." },
  { company: "trident", title: "Carpenter — Fit-out Team", profession: "carpenter", cityId: "pune-in", type: "contract", mode: "onsite", level: "mid", yrs: 2, sal: [400000, 600000], skills: ["Millwork", "Finishing", "Blueprint reading", "Power tools"], summary: "Joinery and fit-out works for office interiors on a rolling contract." },
  { company: "trident", title: "Automotive Mechanic", profession: "mechanic", cityId: "chennai-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [420000, 620000], skills: ["Engine diagnostics", "Repair", "Preventive maintenance", "Two-wheeler service"], summary: "Service and repair a fleet and walk-in customers at a busy workshop." },

  // Other industries — Harborline Logistics / Saffron Table Group
  { company: "harborline", title: "Logistics Coordinator", profession: "logistics_coordinator", cityId: "kolkata-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [450000, 650000], skills: ["Route planning", "Vendor coordination", "Inventory", "Documentation"], summary: "Coordinate daily dispatch, carrier updates and shipment documentation." },
  { company: "harborline", title: "Warehouse Supervisor — Night Shift", profession: "logistics_coordinator", cityId: "chennai-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [550000, 750000], skills: ["Team supervision", "Inventory control", "Safety", "WMS"], summary: "Run the night shift for a 12,000 sqm distribution warehouse." },
  { company: "harborline", title: "Security Officer", profession: "security_officer", cityId: "delhi-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [320000, 450000], skills: ["Surveillance", "Access control", "Incident reporting", "Emergency response"], summary: "Gate, patrol and CCTV duties for a logistics facility with provided uniform." },
  { company: "harborline", title: "Business Operations Consultant", profession: "consultant", cityId: "bengaluru-in", type: "contract", mode: "hybrid", level: "lead", yrs: 7, sal: [3000000, 4000000], skills: ["Process improvement", "Data analysis", "Workshop facilitation", "Change management"], summary: "A 9-month contract to redesign operations processes for a scaling business." },
  { company: "saffron", title: "Sous Chef", profession: "chef", cityId: "mumbai-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [600000, 850000], skills: ["Menu execution", "Kitchen hygiene", "Team supervision", "Inventory"], summary: "Run service stations and lead the line across a 90-cover restaurant." },
  { company: "saffron", title: "Commis Chef", profession: "chef", cityId: "pune-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [300000, 420000], skills: ["Food prep", "Kitchen safety", "Portioning", "Cleaning standards"], summary: "Learn the ropes across prep and service in a high-volume kitchen." },
  { company: "saffron", title: "Freelance Menu Consultant", profession: "consultant", cityId: "singapore-remote", type: "freelance", mode: "remote", level: "senior", yrs: 5, skills: ["Menu engineering", "Costing", "Food trends", "Brand positioning"], summary: "A short remote engagement to rework seasonal menus and pricing." },

  // --- Ludhiana hub: Sutlej Valley Hospital -----------------------------
  { company: "sutlej", title: "Staff Nurse — Emergency Department", profession: "nurse", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [550000, 750000], openings: 3, skills: ["Triage", "Patient care", "Vital monitoring", "Medication administration"], summary: "Run emergency-department triage and treatment bays for a 260-bed hospital." },
  { company: "sutlej", title: "Critical Care Nurse — ICU", profession: "nurse", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 2, sal: [500000, 700000], openings: 2, skills: ["Critical care", "Patient monitoring", "Ventilator management", "Triage"], summary: "Nurse ventilator-supported and high-acuity patients in an 18-bed ICU." },
  { company: "sutlej", title: "Consultant Physician — General Medicine", profession: "doctor", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "senior", yrs: 8, sal: [1800000, 2600000], skills: ["Internal medicine", "Diagnostics", "Patient consultation", "Clinical documentation"], summary: "Lead general-medicine outpatient and ward consults with a team of medical officers." },
  { company: "sutlej", title: "Medical Officer — Night Shift", profession: "doctor", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [1200000, 1600000], skills: ["Emergency care", "Diagnostics", "Patient consultation", "Clinical documentation"], summary: "Cover overnight emergency admissions and escalations with nursing support." },
  { company: "sutlej", title: "Clinical Pharmacist — Inpatient Pharmacy", profession: "pharmacist", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 2, sal: [600000, 850000], skills: ["Pharmacology", "Dispensing", "Drug interaction review", "Patient counselling"], summary: "Run ward-based medication review and outpatient dispensing with clinical oversight." },
  { company: "sutlej", title: "X-Ray & Imaging Technician", profession: "lab_technician", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [350000, 480000], skills: ["Radiography", "Equipment calibration", "Patient positioning", "Quality control"], summary: "Produce diagnostic radiographs and maintain imaging equipment quality standards." },
  { company: "sutlej", title: "Physiotherapist — Outpatient Rehab", profession: "physiotherapist", cityId: "ludhiana-in", type: "full_time", mode: "hybrid", level: "mid", yrs: 2, sal: [450000, 650000], skills: ["Rehabilitation", "Manual therapy", "Exercise prescription", "Post-surgical recovery"], summary: "Plan and deliver rehabilitation programmes for post-surgical and orthopaedic patients." },
  { company: "sutlej", title: "Dental Surgeon — Part-time Clinic", profession: "dentist", cityId: "ludhiana-in", type: "part_time", mode: "onsite", level: "mid", yrs: 2, sal: [600000, 900000], skills: ["Restorative dentistry", "Root canal treatment", "Patient consultation", "Sterilisation"], summary: "Provide restorative and preventive dental treatment in a four-chair community clinic." },
  { company: "sutlej", title: "Healthcare Assistant — General Ward", profession: "healthcare_assistant", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [220000, 320000], openings: 4, skills: ["Patient support", "Mobility assistance", "Vitals recording", "Hygiene care"], summary: "Support nurses and clinicians with daily patient care on a general ward." },

  // --- Ludhiana hub: Legacy Cycle Works ---------------------------------
  { company: "bicycleworks", title: "Mechanical Engineer — Product Development", profession: "mechanical_engineer", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [700000, 1000000], skills: ["SolidWorks", "GD&T", "Manufacturing processes", "Preventive maintenance"], summary: "Design and iterate bicycle frames and components from concept to production release." },
  { company: "bicycleworks", title: "Process Engineer — Assembly Line", profession: "mechanical_engineer", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [650000, 950000], skills: ["Lean manufacturing", "Process improvement", "Quality control", "Production planning"], summary: "Balance and improve assembly-line flow, yield and changeover times." },
  { company: "bicycleworks", title: "Industrial Designer — Cycle Frames", profession: "designer", cityId: "ludhiana-in", type: "full_time", mode: "hybrid", level: "mid", yrs: 2, sal: [650000, 950000], skills: ["Concept sketching", "CAD modelling", "Prototyping", "Materials knowledge"], summary: "Shape frame aesthetics and colourways from concept sketches through to prototype sign-off." },
  { company: "bicycleworks", title: "Industrial Electrician", profession: "electrician", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [400000, 560000], skills: ["Wiring", "Panel installation", "Fault finding", "Safety compliance"], summary: "Maintain and upgrade electrical installations across production floors." },
  { company: "bicycleworks", title: "Machine Maintenance Technician", profession: "mechanic", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [420000, 600000], skills: ["Engine diagnostics", "Preventive maintenance", "Hydraulic systems", "Repair"], summary: "Keep welding, painting and assembly machinery running to schedule." },
  { company: "bicycleworks", title: "Sales Executive — Bicycle Dealers", profession: "sales_executive", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [400000, 700000], openings: 3, skills: ["Lead generation", "CRM", "Client presentation", "Negotiation"], summary: "Manage dealer relationships and grow sales across Punjab and Himachal." },
  { company: "bicycleworks", title: "Inventory Controller", profession: "logistics_coordinator", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 2, sal: [420000, 580000], skills: ["Inventory control", "WMS", "Stock reconciliation", "Safety"], summary: "Own raw-material and finished-goods stock accuracy across two warehouses." },

  // --- Ludhiana hub: Phoenix Hosiery Mills ------------------------------
  { company: "hosiery", title: "Export Sales Manager", profession: "sales_executive", cityId: "ludhiana-in", type: "full_time", mode: "hybrid", level: "lead", yrs: 6, sal: [900000, 1400000], skills: ["Lead generation", "CRM", "Negotiation", "Client presentation"], summary: "Own export accounts end-to-end, from sampling and pricing to shipment sign-off." },
  { company: "hosiery", title: "Merchandiser — Export Accounts", profession: "marketing_specialist", cityId: "ludhiana-in", type: "full_time", mode: "hybrid", level: "mid", yrs: 3, sal: [550000, 800000], skills: ["Order coordination", "Client communication", "Documentation", "Excel"], summary: "Coordinate buyer orders, sampling timelines and shipment documentation." },
  { company: "hosiery", title: "Production Planner", profession: "project_manager", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [600000, 850000], skills: ["Production planning", "Scheduling", "Inventory", "Stakeholder management"], summary: "Plan knit-to-pack production schedules against buyer delivery windows." },
  { company: "hosiery", title: "Textile Mechanic", profession: "mechanic", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [380000, 540000], skills: ["Preventive maintenance", "Fault finding", "Repair", "Machine setup"], summary: "Service knitting and finishing machines and cut unplanned downtime." },
  { company: "hosiery", title: "Warehouse Assistant", profession: "logistics_coordinator", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [240000, 340000], openings: 4, skills: ["Inventory", "Documentation", "Loading", "Safety"], summary: "Pick, pack and document despatches for export consignments." },
  { company: "hosiery", title: "Accounts Executive", profession: "accountant", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [400000, 560000], skills: ["Financial reporting", "Tally", "GST", "Excel"], summary: "Maintain ledgers, prepare GST returns and support month-end close." },
  { company: "hosiery", title: "E-commerce Content Writer", profession: "content_writer", cityId: "ludhiana-in", type: "full_time", mode: "remote", level: "junior", yrs: 1, sal: [350000, 520000], skills: ["Copywriting", "SEO writing", "Editing", "Research"], summary: "Write product and category copy for the group's direct-to-consumer store — fully remote." },

  // --- Ludhiana hub: Doab Agri Systems ----------------------------------
  { company: "doab", title: "Field Service Technician", profession: "mechanic", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 2, sal: [420000, 620000], skills: ["Engine diagnostics", "Preventive maintenance", "Repair", "Customer service"], summary: "Diagnose and repair implements at dealer sites across the Punjab belt." },
  { company: "doab", title: "Sales Engineer — Tractor Implements", profession: "sales_executive", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [700000, 1050000], skills: ["Lead generation", "Client presentation", "Product demonstration", "Negotiation"], summary: "Demonstrate implements to dealers and large farms and close the technical sale." },
  { company: "doab", title: "Design Engineer — Implements", profession: "mechanical_engineer", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [800000, 1150000], skills: ["SolidWorks", "GD&T", "Prototyping", "Manufacturing processes"], summary: "Design rotavators, seed drills and tillage equipment from field feedback to release." },
  { company: "doab", title: "Electrical Technician — Controls", profession: "electrician", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [360000, 520000], skills: ["Wiring", "PLC", "Fault finding", "Safety compliance"], summary: "Wire and troubleshoot control panels for implements and test rigs." },
  { company: "doab", title: "R&D Intern — Farm Equipment", profession: "mechanical_engineer", cityId: "ludhiana-in", type: "internship", mode: "onsite", level: "entry", yrs: 0, sal: [180000, 260000], skills: ["CAD modelling", "Research", "Documentation", "Problem solving"], summary: "A 6-month paid internship supporting the implement design team." },
  { company: "doab", title: "Branch Accountant", profession: "accountant", cityId: "ludhiana-in", type: "full_time", mode: "hybrid", level: "mid", yrs: 3, sal: [650000, 900000], skills: ["Financial reporting", "Auditing", "GST", "Compliance"], summary: "Own branch-level reporting, stock reconciliation and compliance for two depots." },

  // --- Ludhiana hub: Ravi Valley Schools --------------------------------
  { company: "ravischools", title: "Physics Teacher (Classes 9–12)", profession: "teacher", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [500000, 700000], skills: ["Curriculum delivery", "Lesson planning", "Assessment", "Classroom management"], summary: "Teach senior-secondary physics and prepare students for board examinations." },
  { company: "ravischools", title: "Primary Teacher (Classes 1–5)", profession: "teacher", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [360000, 500000], openings: 2, skills: ["Classroom management", "Lesson planning", "Reading support", "Assessment"], summary: "Lead a primary classroom with a warm, structured approach to foundational learning." },
  { company: "ravischools", title: "Computer Science Teacher", profession: "teacher", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 2, sal: [450000, 650000], skills: ["Python", "Curriculum delivery", "Lesson planning", "Assessment"], summary: "Teach computer science from middle school upward and run the coding club." },
  { company: "ravischools", title: "Teaching Assistant — Middle School", profession: "teaching_assistant", cityId: "ludhiana-in", type: "part_time", mode: "onsite", level: "entry", yrs: 0, sal: [240000, 340000], skills: ["Classroom support", "Material preparation", "Student monitoring", "Reading support"], summary: "Support subject teachers with classroom delivery and small-group practice." },

  // --- Ludhiana hub: Bazaar & Co Retail ---------------------------------
  { company: "bazaar", title: "Retail Store Manager", profession: "sales_executive", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 4, sal: [600000, 850000], skills: ["Team supervision", "Client presentation", "Inventory", "CRM"], summary: "Run a 60-member flagship store: people, stock, targets and customer experience." },
  { company: "bazaar", title: "Sales Associate — Floor", profession: "sales_executive", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [260000, 380000], openings: 6, skills: ["Client presentation", "Lead generation", "Product knowledge", "Cash handling"], summary: "Serve customers on the fashion floor and hit daily sales targets." },
  { company: "bazaar", title: "Visual Merchandiser", profession: "designer", cityId: "ludhiana-in", type: "contract", mode: "onsite", level: "junior", yrs: 1, sal: [350000, 500000], skills: ["Layout design", "Colour theory", "Brand guidelines", "Photography"], summary: "A 6-month contract refreshing window and in-store displays to the brand playbook." },
  { company: "bazaar", title: "Billing & Accounts Executive", profession: "accountant", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [240000, 340000], skills: ["Tally", "Excel", "GST", "Cash handling"], summary: "Run billing counters and reconcile daily cash and card settlements." },
  { company: "bazaar", title: "Stock Controller", profession: "logistics_coordinator", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 2, sal: [400000, 560000], skills: ["Inventory control", "Stock reconciliation", "WMS", "Safety"], summary: "Keep shelf and back-room stock accurate across the flagship and two outlets." },
  { company: "bazaar", title: "Night Security Guard", profession: "security_officer", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [220000, 300000], openings: 3, skills: ["Surveillance", "Access control", "Incident reporting", "Emergency response"], summary: "Overnight gate, patrol and CCTV duties for retail premises." },
  { company: "bazaar", title: "Digital Marketing Executive", profession: "marketing_specialist", cityId: "ludhiana-in", type: "full_time", mode: "hybrid", level: "junior", yrs: 1, sal: [400000, 600000], skills: ["SEO", "Paid campaigns", "Analytics", "Content strategy"], summary: "Grow footfall and online orders with local campaigns and store content." },

  // --- Jalandhar: Doab Foods -------------------------------------------
  { company: "doabfoods", title: "Production Engineer — Bakery Line", profession: "mechanical_engineer", cityId: "jalandhar-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [650000, 900000], skills: ["Production planning", "Preventive maintenance", "Quality control", "Process improvement"], summary: "Keep the bakery line efficient, safe and food-safe from mixer to packer." },
  { company: "doabfoods", title: "Food Safety & Quality Officer", profession: "lab_technician", cityId: "jalandhar-in", type: "full_time", mode: "onsite", level: "mid", yrs: 2, sal: [500000, 700000], skills: ["Quality control", "Documentation", "Auditing", "Equipment calibration"], summary: "Own hygiene audits, traceability records and lab checks for a packaged-food plant." },
  { company: "doabfoods", title: "Route Sales Executive", profession: "sales_executive", cityId: "jalandhar-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [400000, 650000], openings: 3, skills: ["Lead generation", "Client presentation", "Negotiation", "CRM"], summary: "Run a daily retail route, grow orders and keep van stock accurate." },
  { company: "doabfoods", title: "Supply Chain Executive", profession: "logistics_coordinator", cityId: "jalandhar-in", type: "full_time", mode: "onsite", level: "mid", yrs: 2, sal: [500000, 700000], skills: ["Route planning", "Vendor coordination", "Inventory", "Documentation"], summary: "Coordinate inbound ingredients and outbound dispatch against production plans." },
  { company: "doabfoods", title: "Maintenance Fitter", profession: "mechanic", cityId: "jalandhar-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [420000, 580000], skills: ["Preventive maintenance", "Fault finding", "Repair", "Machine setup"], summary: "Maintain ovens, mixers and packing machinery on rotating shifts." },

  // --- Amritsar: Heritage Trails Hospitality ----------------------------
  { company: "heritage", title: "Chef de Partie", profession: "chef", cityId: "amritsar-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [500000, 700000], skills: ["Menu execution", "Kitchen hygiene", "Team supervision", "Inventory"], summary: "Run a kitchen station across a busy heritage hotel restaurant." },
  { company: "heritage", title: "Restaurant Service Manager", profession: "sales_executive", cityId: "amritsar-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [550000, 750000], skills: ["Client presentation", "Team supervision", "CRM", "Negotiation"], summary: "Lead floor service for hotel guests and walking-in diners through peak season." },
  { company: "heritage", title: "Maintenance Technician (HVAC & Plumbing)", profession: "mechanic", cityId: "amritsar-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [450000, 620000], skills: ["Pipe fitting", "Leak repair", "Preventive maintenance", "Fault finding"], summary: "Keep guest rooms and common areas comfortable across three heritage properties." },
  { company: "heritage", title: "Social Media & Content Coordinator", profession: "content_writer", cityId: "amritsar-in", type: "full_time", mode: "hybrid", level: "junior", yrs: 1, sal: [350000, 500000], skills: ["Copywriting", "SEO writing", "Editing", "Content strategy"], summary: "Tell the property's story across social channels and the travel journal." },
  { company: "heritage", title: "Guest Relations Executive", profession: "sales_executive", cityId: "amritsar-in", type: "full_time", mode: "onsite", level: "junior", yrs: 1, sal: [320000, 450000], skills: ["Client presentation", "CRM", "Documentation", "Negotiation"], summary: "Handle arrivals, special requests and guest communication with warmth." },

  // --- Punjab spread (existing national employers) ----------------------
  { company: "northwind", title: "IT Support Engineer — Chandigarh Office", profession: "it_support", cityId: "chandigarh-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [400000, 550000], skills: ["Helpdesk", "Windows administration", "Networking basics", "Ticketing"], summary: "First-line support for the Chandigarh delivery centre — devices, accounts and tickets." },
  { company: "northwind", title: "Software Developer — Mohali Delivery Centre", profession: "software_developer", cityId: "mohali-in", type: "full_time", mode: "hybrid", level: "mid", yrs: 3, sal: [1600000, 2400000], skills: ["TypeScript", "React", "Node.js", "SQL"], summary: "Ship full-stack features from the Mohali centre on a hybrid schedule." },
  { company: "meridian", title: "Staff Nurse — Patiala Clinic", profession: "nurse", cityId: "patiala-in", type: "full_time", mode: "onsite", level: "mid", yrs: 2, sal: [480000, 650000], skills: ["Patient care", "Vital monitoring", "Medication administration", "Wound care"], summary: "Deliver outpatient nursing care in a busy community clinic." },
  { company: "meridian", title: "Lab Technician — Hoshiarpur", profession: "lab_technician", cityId: "hoshiarpur-in", type: "full_time", mode: "onsite", level: "entry", yrs: 0, sal: [320000, 450000], skills: ["Sample processing", "Microbiology", "Equipment calibration", "Quality control"], summary: "Process routine samples with strict quality control at a district clinic." },
  { company: "ledger", title: "Audit Associate — Chandigarh", profession: "accountant", cityId: "chandigarh-in", type: "full_time", mode: "hybrid", level: "junior", yrs: 1, sal: [550000, 800000], skills: ["Financial reporting", "Auditing", "GST", "Excel"], summary: "Support statutory audit fieldwork for mid-market clients across the tricity." },
  { company: "sunrise", title: "Science Teacher — Patiala Campus", profession: "teacher", cityId: "patiala-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [550000, 750000], skills: ["Physics", "Practical demonstrations", "Lesson planning", "Student assessment"], summary: "Teach middle-school science with hands-on practicals on a green campus." },
  { company: "arcline", title: "Site Supervisor — Jalandhar Project", profession: "civil_engineer", cityId: "jalandhar-in", type: "full_time", mode: "onsite", level: "mid", yrs: 4, sal: [800000, 1100000], skills: ["Site supervision", "AutoCAD", "Quality control", "Client coordination"], summary: "Supervise daily execution on a commercial build in Jalandhar." },
  { company: "harborline", title: "Warehouse Executive — Ludhiana Hub", profession: "logistics_coordinator", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 2, sal: [450000, 620000], skills: ["Team supervision", "Inventory control", "Safety", "WMS"], summary: "Run inbound and outbound flow at the Ludhiana distribution hub." },
  { company: "trident", title: "Security Supervisor — Ludhiana Campus", profession: "security_officer", cityId: "ludhiana-in", type: "full_time", mode: "onsite", level: "mid", yrs: 3, sal: [380000, 520000], skills: ["Surveillance", "Access control", "Incident reporting", "Team supervision"], summary: "Supervise gate, patrol and CCTV teams across a commercial campus." },
];

// --- Demo candidates -------------------------------------------------------

interface SeedCandidate {
  email: string;
  fullName: string;
  profession: string;
  level: ExperienceLevel;
  years: number;
  cityId: string;
  headline: string;
  bio: string;
  skills: string[];
  qualifications: Array<{ title: string; institution: string; year: string }>;
  employmentTypes: EmploymentType[];
  workModes: WorkMode[];
  minSalary: number | null;
  availability: CandidateProfile["availability"];
  /** Candidates with seeded interviews have given consent, as in the real flow. */
  interviewConsent?: boolean;
}

const PRIYA = "priya@workhop.dev";
const SIMRAN = "simran@workhop.dev";
const GURPREET = "gurpreet@workhop.dev";
const AMAN = "aman@workhop.dev";
const JASLEEN = "jasleen@workhop.dev";
const NAVRAJ = "navraj@workhop.dev";
const KIRAN = "kiran@workhop.dev";

const CANDIDATES: SeedCandidate[] = [
  {
    email: PRIYA,
    fullName: "Priya Sharma",
    profession: "nurse",
    level: "mid",
    years: 4,
    cityId: "bengaluru-in",
    headline: "Registered nurse focused on patient safety and critical care",
    bio: "Four years across medical–surgical and intensive care units. Comfortable with high-acuity patients, medication safety and clear handover documentation.",
    skills: [
      "Patient care",
      "Vital monitoring",
      "Medication administration",
      "Wound care",
      "Critical care",
      "Patient monitoring",
    ],
    qualifications: [
      { title: "GNM Nursing", institution: "Redeemed School of Nursing", year: "2020" },
      { title: "BNLS Certified", institution: "Indian Resuscitation Council", year: "2021" },
    ],
    employmentTypes: ["full_time", "part_time"],
    workModes: ["onsite", "hybrid"],
    minSalary: 600000,
    availability: "within_month",
    interviewConsent: true,
  },
  {
    email: SIMRAN,
    fullName: "Simran Kaur",
    profession: "nurse",
    level: "mid",
    years: 5,
    cityId: "ludhiana-in",
    headline: "Emergency and critical-care nurse trained for high-acuity wards",
    bio: "Five years across emergency and ICU units in Ludhiana — triage, ventilator-supported patients and calm, documented handovers on night shifts.",
    skills: [
      "Patient care",
      "Vital monitoring",
      "Medication administration",
      "Wound care",
      "Triage",
      "Critical care",
      "Patient monitoring",
    ],
    qualifications: [
      { title: "GNM Nursing", institution: "Ludhiana College of Nursing", year: "2019" },
      { title: "Critical Care Nursing (Cert.)", institution: "Indian Nursing Council", year: "2022" },
    ],
    employmentTypes: ["full_time", "part_time"],
    workModes: ["onsite", "hybrid"],
    minSalary: 500000,
    availability: "within_month",
    interviewConsent: true,
  },
  {
    email: GURPREET,
    fullName: "Gurpreet Singh",
    profession: "software_developer",
    level: "mid",
    years: 4,
    cityId: "ludhiana-in",
    headline: "Full-stack developer shipping TypeScript web products",
    bio: "Four years building React and Node.js applications for retail and logistics clients, with a hybrid working style and a testing habit.",
    skills: [
      "TypeScript",
      "React",
      "Node.js",
      "SQL",
      "Git",
      "Testing",
      "System design",
    ],
    qualifications: [
      { title: "B.Tech Computer Science", institution: "Chandigarh University", year: "2020" },
    ],
    employmentTypes: ["full_time", "contract"],
    workModes: ["hybrid", "remote", "onsite"],
    minSalary: 1400000,
    availability: "within_quarter",
    interviewConsent: true,
  },
  {
    email: AMAN,
    fullName: "Aman Verma",
    profession: "accountant",
    level: "mid",
    years: 3,
    cityId: "ludhiana-in",
    headline: "Accountant handling GST, ledgers and statutory compliance",
    bio: "Three years preparing financial statements, GST returns and Tally reports for a Ludhiana trading business.",
    skills: [
      "Financial reporting",
      "Tally",
      "GST",
      "Excel",
      "Auditing",
      "Compliance",
      "Income tax filing",
    ],
    qualifications: [
      { title: "B.Com", institution: "DAV College", year: "2021" },
      { title: "CA Inter (Group 2)", institution: "ICAI", year: "2023" },
    ],
    employmentTypes: ["full_time"],
    workModes: ["hybrid", "onsite"],
    minSalary: 500000,
    availability: "immediate",
    interviewConsent: true,
  },
  {
    email: JASLEEN,
    fullName: "Jasleen Kaur",
    profession: "teacher",
    level: "mid",
    years: 4,
    cityId: "ludhiana-in",
    headline: "Physics teacher for board classes with a B.Ed.",
    bio: "Four years teaching physics at the secondary level, plus a school Python club I run after class.",
    skills: [
      "Curriculum delivery",
      "Lesson planning",
      "Assessment",
      "Classroom management",
      "Physics",
      "Practical demonstrations",
      "Python",
    ],
    qualifications: [
      { title: "M.Sc. Physics", institution: "Punjab University", year: "2019" },
      { title: "B.Ed.", institution: "Ludhiana College of Education", year: "2020" },
    ],
    employmentTypes: ["full_time", "part_time"],
    workModes: ["onsite", "hybrid"],
    minSalary: 450000,
    availability: "within_month",
    interviewConsent: true,
  },
  {
    email: NAVRAJ,
    fullName: "Navraj Singh",
    profession: "mechanical_engineer",
    level: "mid",
    years: 5,
    cityId: "ludhiana-in",
    headline: "Mechanical design engineer for automotive and farm equipment",
    bio: "Five years of SolidWorks design, GD&T drawings and line-side problem solving for component manufacturers.",
    skills: [
      "SolidWorks",
      "GD&T",
      "Manufacturing processes",
      "Preventive maintenance",
      "AutoCAD",
      "Quality control",
      "Prototyping",
    ],
    qualifications: [
      { title: "B.Tech Mechanical Engineering", institution: "Punjab Technical University", year: "2019" },
    ],
    employmentTypes: ["full_time"],
    workModes: ["onsite", "hybrid"],
    minSalary: 700000,
    availability: "within_quarter",
    interviewConsent: true,
  },
  {
    email: KIRAN,
    fullName: "Kiran Bala",
    profession: "sales_executive",
    level: "junior",
    years: 2,
    cityId: "ludhiana-in",
    headline: "Dealer-facing sales executive for the Ludhiana market",
    bio: "Two years of retail and dealer sales — lead generation, follow-ups and closing with a CRM.",
    skills: [
      "Lead generation",
      "CRM",
      "Client presentation",
      "Negotiation",
      "Product knowledge",
      "Cash handling",
    ],
    qualifications: [{ title: "BBA", institution: "Sikh National College", year: "2023" }],
    employmentTypes: ["full_time"],
    workModes: ["onsite", "hybrid"],
    minSalary: 350000,
    availability: "immediate",
  },
];

// --- Seeded application pipeline ------------------------------------------

interface SeedApplication {
  candidate: string;
  jobTitle: string;
  status: ApplicationStatus;
  why: string;
}

const APPLICATIONS: SeedApplication[] = [
  // Simran Kaur — nurse, Ludhiana
  { candidate: SIMRAN, jobTitle: "Staff Nurse — Emergency Department", status: "offer_made", why: "Three years in a busy emergency department taught me that triage speed and calm handovers matter more than anything." },
  { candidate: SIMRAN, jobTitle: "Critical Care Nurse — ICU", status: "shortlisted", why: "My ICU rotation covered ventilator-supported patients and night-shift critical care." },
  { candidate: SIMRAN, jobTitle: "Staff Nurse — Patiala Clinic", status: "under_review", why: "A clinic-based role suits my preference for continuity of care with the same patients." },
  { candidate: SIMRAN, jobTitle: "Physiotherapist — Outpatient Rehab", status: "rejected", why: "I am exploring adjacent patient-facing roles even though my core training is in nursing." },
  { candidate: SIMRAN, jobTitle: "Healthcare Assistant — General Ward", status: "withdrawn", why: "I applied early in my search and withdrew once an ICU opportunity progressed further." },

  // Gurpreet Singh — software developer, Ludhiana
  { candidate: GURPREET, jobTitle: "Software Developer — Mohali Delivery Centre", status: "interview_completed", why: "A hybrid delivery centre a short drive from Ludhiana fits exactly how I like to work." },
  { candidate: GURPREET, jobTitle: "IT Support Engineer — Chandigarh Office", status: "submitted", why: "I am open to support-track work while I look for the right product role." },
  { candidate: GURPREET, jobTitle: "Backend Engineer (Go)", status: "rejected", why: "I have built small Go services in side projects and want to grow into event-driven backends." },

  // Aman Verma — accountant, Ludhiana
  { candidate: AMAN, jobTitle: "Accounts Executive", status: "interview_completed", why: "I handle day-to-day ledgers, GST returns and Tally reporting for a trading firm." },
  { candidate: AMAN, jobTitle: "Branch Accountant", status: "under_review", why: "Three years of branch-level reporting makes me a good fit for a multi-depot setup." },
  { candidate: AMAN, jobTitle: "Billing & Accounts Executive", status: "withdrawn", why: "I applied before a better-matched role came up and withdrew to keep my pipeline honest." },
  { candidate: AMAN, jobTitle: "Audit Associate — Chandigarh", status: "submitted", why: "I want sharper audit exposure after two busy filing seasons." },

  // Jasleen Kaur — teacher, Ludhiana
  { candidate: JASLEEN, jobTitle: "Physics Teacher (Classes 9–12)", status: "interview_completed", why: "I teach physics to board classes and my M.Sc. and B.Ed. line up with senior secondary work." },
  { candidate: JASLEEN, jobTitle: "Primary Teacher (Classes 1–5)", status: "under_review", why: "I started in primary classes and would happily return to early-years teaching." },
  { candidate: JASLEEN, jobTitle: "Computer Science Teacher", status: "submitted", why: "I run a Python club after school and want to teach computer science formally." },
  { candidate: JASLEEN, jobTitle: "Teaching Assistant — Middle School", status: "submitted", why: "Part-time classroom support fits neatly alongside my current school schedule." },
  { candidate: JASLEEN, jobTitle: "Freelance Science Tutor (Online)", status: "withdrawn", why: "Online tutoring clashed with my timetable, so I withdrew early." },

  // Navraj Singh — mechanical engineer, Ludhiana
  { candidate: NAVRAJ, jobTitle: "Mechanical Engineer — Product Development", status: "interview_invited", why: "Five years of component design with SolidWorks and GD&T maps directly onto this role." },
  { candidate: NAVRAJ, jobTitle: "Design Engineer — Implements", status: "shortlisted", why: "I design agricultural implements and understand field-duty constraints first-hand." },
  { candidate: NAVRAJ, jobTitle: "Process Engineer — Assembly Line", status: "submitted", why: "Lean line balancing is exactly where I want to deepen my experience." },
  { candidate: NAVRAJ, jobTitle: "Machine Maintenance Technician", status: "under_review", why: "I keep our line running through planned maintenance and would consider a hands-on switch." },
  { candidate: NAVRAJ, jobTitle: "Field Service Technician", status: "submitted", why: "I enjoy customer-side troubleshooting and travelling within Punjab." },

  // Kiran Bala — sales, Ludhiana
  { candidate: KIRAN, jobTitle: "Sales Executive — Bicycle Dealers", status: "interview_invited", why: "Two years of dealer-facing sales, most of it in Ludhiana's bicycle market." },
  { candidate: KIRAN, jobTitle: "Export Sales Manager", status: "rejected", why: "I would love to grow into export sales, though I know I am short of the required years." },
  { candidate: KIRAN, jobTitle: "Sales Associate — Floor", status: "under_review", why: "I am happy to start on the floor and learn retail operations from the front." },
  { candidate: KIRAN, jobTitle: "Route Sales Executive", status: "submitted", why: "I know the local market routes and enjoy the pace of daily stops." },
  { candidate: KIRAN, jobTitle: "Guest Relations Executive", status: "submitted", why: "Guest-facing service is a natural fit for my communication style." },

  // Priya Sharma — demo candidate
  { candidate: PRIYA, jobTitle: "Registered Nurse — Med-Surg Ward", status: "offer_made", why: "Four years across med-surg and ICU wards, with strong medication-safety habits." },
  { candidate: PRIYA, jobTitle: "ICU Staff Nurse", status: "interview_invited", why: "I want to stay critical-care focused and grow into high-acuity admissions." },
  { candidate: PRIYA, jobTitle: "Healthcare Assistant — Community Clinic", status: "under_review", why: "Community clinic hours would fit my schedule while I complete a certification." },
  { candidate: PRIYA, jobTitle: "Clinical Pharmacist", status: "rejected", why: "I am exploring adjacent clinical roles even though my training is in nursing." },
];

/** Statuses an application passes through after submission, in order. */
const STATUS_CHAIN: Record<ApplicationStatus, ApplicationStatus[]> = {
  submitted: [],
  under_review: ["under_review"],
  interview_invited: ["under_review", "interview_invited"],
  interview_completed: ["under_review", "interview_invited", "interview_completed"],
  shortlisted: ["under_review", "interview_invited", "interview_completed", "shortlisted"],
  offer_made: [
    "under_review",
    "interview_invited",
    "interview_completed",
    "shortlisted",
    "offer_made",
  ],
  rejected: ["under_review", "rejected"],
  withdrawn: ["under_review", "withdrawn"],
};

const EVENT_NOTES: Record<Exclude<ApplicationStatus, "submitted">, string> = {
  under_review: "Application received — now under review",
  interview_invited: "Preliminary interview invitation sent",
  interview_completed: "Preliminary interview completed",
  shortlisted: "Shortlisted for the next round",
  offer_made: "Offer made",
  rejected: "Not proceeding with this application",
  withdrawn: "Candidate withdrew the application",
};

// --- Seeded interviews -----------------------------------------------------

interface SeedInterview {
  candidate: string;
  jobTitle: string;
  /** Complete sessions get a full answer set and a rule-based report. */
  complete: boolean;
  /** How many of the job's listed skills the answers should evidence. */
  coveredSkills?: number;
  /** For in-progress sessions: how many answers are already saved. */
  savedAnswers?: number;
}

/**
 * Kiran's `interview_invited` application intentionally has NO session: the
 * candidate hits the live consent step, which is part of the demo flow.
 */
const INTERVIEW_SEEDS: SeedInterview[] = [
  { candidate: SIMRAN, jobTitle: "Staff Nurse — Emergency Department", complete: true },
  { candidate: SIMRAN, jobTitle: "Critical Care Nurse — ICU", complete: true },
  { candidate: PRIYA, jobTitle: "Registered Nurse — Med-Surg Ward", complete: true },
  { candidate: GURPREET, jobTitle: "Software Developer — Mohali Delivery Centre", complete: true },
  { candidate: AMAN, jobTitle: "Accounts Executive", complete: true, coveredSkills: 2 },
  { candidate: JASLEEN, jobTitle: "Physics Teacher (Classes 9–12)", complete: true },
  { candidate: NAVRAJ, jobTitle: "Design Engineer — Implements", complete: true },
  { candidate: NAVRAJ, jobTitle: "Mechanical Engineer — Product Development", complete: false, savedAnswers: 2 },
  { candidate: PRIYA, jobTitle: "ICU Staff Nurse", complete: false, savedAnswers: 3 },
];

// --- Seeded messages, saved jobs and career tasks ---------------------------

const CONVERSATIONS: Array<{
  candidate: string;
  jobTitle: string;
  employerMsg: string;
  candidateMsg: string;
}> = [
  {
    candidate: SIMRAN,
    jobTitle: "Staff Nurse — Emergency Department",
    employerMsg:
      "Hi Simran — your application stood out and we would like to extend an offer. Could we talk about a start date in the next week?",
    candidateMsg:
      "Thank you! I can join within a month. I am free to talk tomorrow afternoon if that suits you.",
  },
  {
    candidate: SIMRAN,
    jobTitle: "Critical Care Nurse — ICU",
    employerMsg:
      "Hi Simran — you have been shortlisted for the ICU role. We will schedule the next round shortly.",
    candidateMsg:
      "Great news, thank you. My shifts finish by 4 pm most days if that helps with scheduling.",
  },
  {
    candidate: PRIYA,
    jobTitle: "Registered Nurse — Med-Surg Ward",
    employerMsg:
      "Hi Priya — we are pleased to extend an offer for the Med-Surg ward. Please review the details and confirm your availability.",
    candidateMsg:
      "Thank you for the offer! I will review everything today and come back to you with my start-date availability.",
  },
];

const SAVED_JOBS: Array<{ candidate: string; titles: string[] }> = [
  { candidate: PRIYA, titles: ["ICU Staff Nurse", "Registered Nurse — Med-Surg Ward", "Staff Nurse — Emergency Department"] },
  { candidate: SIMRAN, titles: ["Staff Nurse — Emergency Department", "Critical Care Nurse — ICU", "Staff Nurse — Patiala Clinic"] },
  { candidate: GURPREET, titles: ["Software Developer — Mohali Delivery Centre", "Backend Engineer (Go)"] },
  { candidate: AMAN, titles: ["Branch Accountant", "Accounts Executive"] },
  { candidate: JASLEEN, titles: ["Physics Teacher (Classes 9–12)", "Computer Science Teacher"] },
  { candidate: NAVRAJ, titles: ["Mechanical Engineer — Product Development", "Design Engineer — Implements", "Process Engineer — Assembly Line"] },
  { candidate: KIRAN, titles: ["Sales Executive — Bicycle Dealers", "Route Sales Executive"] },
];

const CAREER_TASKS: Array<{
  candidate: string;
  skill: string;
  targetRole: string;
  activity: string;
  rationale: string;
  status?: CareerTaskStatus;
  evidence?: string;
}> = [
  { candidate: PRIYA, skill: "Wound care", targetRole: "Registered Nurse", activity: "Complete a wound-care certification module", rationale: "The Med-Surg ward lists wound care — a certificate makes the evidence explicit." },
  { candidate: SIMRAN, skill: "Critical care", targetRole: "ICU Staff Nurse", activity: "Complete a BLS refresher and log two simulations", rationale: "The ICU listing asks for critical care; refreshers keep your evidence current.", status: "in_progress" },
  { candidate: GURPREET, skill: "System design", targetRole: "Senior Software Developer", activity: "Write an architecture note for a side project", rationale: "Senior roles weigh system design; a short write-up is easy to show a hiring manager." },
  { candidate: AMAN, skill: "GST", targetRole: "Branch Accountant", activity: "Reconcile a month of sample GSTR-3B data end to end", rationale: "GST appears on three of your target roles.", status: "completed", evidence: "Reconciled a full sample month with zero mismatches" },
  { candidate: JASLEEN, skill: "Assessment", targetRole: "Physics Teacher (Classes 9–12)", activity: "Build a short question bank with answer rubrics", rationale: "Board classes lean heavily on assessment quality." },
  { candidate: NAVRAJ, skill: "GD&T", targetRole: "Design Engineer — Implements", activity: "Finish a GD&T refresher and apply it to one production drawing", rationale: "Your target roles list GD&T explicitly.", status: "in_progress" },
  { candidate: KIRAN, skill: "CRM", targetRole: "Sales Executive", activity: "Log a week of follow-ups in a free CRM", rationale: "Every sales listing here asks for CRM discipline." },
];

// --- Seed helpers ----------------------------------------------------------

/**
 * Deterministic offset (in degrees) derived from a string, used to scatter the
 * vacancies of one city across a believable few-kilometre area.
 *
 * Every seeded job used to inherit its city's exact centroid, so all 42
 * Ludhiana vacancies landed on a single coordinate: the map showed one cluster
 * that could never expand into individual pins. The offset is hashed from the
 * job title rather than random, so a reseed produces the identical layout and
 * the demo is reproducible.
 */
function scatterFor(seedText: string, spreadKm = 3.5): { dLat: number; dLng: number } {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const next = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 10_000) / 10_000; // 0..1
  };
  const angle = next() * Math.PI * 2;
  const radius = (0.25 + next() * 0.75) * spreadKm; // 0.25..1.0 × spread
  return {
    dLat: (radius * Math.cos(angle)) / 111.32,
    dLng: (radius * Math.sin(angle)) / (111.32 * Math.cos((30.9 * Math.PI) / 180)),
  };
}

function responsibilitiesFor(title: string, skills: string[], city: string): string[] {
  const [a, b, c] = skills;
  return [
    `Own day-to-day ${title.toLowerCase()} work for the ${city} team`,
    a ? `Apply ${a.toLowerCase()} skills to real deliverables` : "Deliver core role responsibilities",
    b && c
      ? `Collaborate with colleagues using ${b.toLowerCase()} and ${c.toLowerCase()}`
      : "Collaborate with colleagues and stakeholders",
    "Keep accurate records and follow quality, safety and compliance standards",
  ];
}

function requirementsFor(
  level: ExperienceLevel,
  yrs: number,
  skills: string[],
  mode: WorkMode,
  city: string,
): string[] {
  return [
    yrs > 0
      ? `${yrs}+ years of relevant experience (${EXPERIENCE_LABELS[level]})`
      : `${EXPERIENCE_LABELS[level]} role — training provided, no prior experience required`,
    skills.length
      ? `Working knowledge of ${skills.slice(0, 3).join(", ")}`
      : "Relevant working knowledge for the role",
    `Qualification or certification appropriate to the role`,
    `Comfortable working ${WORK_MODE_LABELS[mode].toLowerCase()} from ${city}`,
  ];
}

const AVAILABILITY_PHRASE: Record<CandidateProfile["availability"], string> = {
  immediate: "immediately",
  within_month: "within a month",
  within_quarter: "within a quarter",
  open: "with flexible notice",
};

function coverLetterFor(profile: CandidateProfile, job: Job, why: string): string {
  return (
    `I am applying for ${job.title} in ${job.city}. ${why} ` +
    `I bring ${profile.yearsExperience} years of experience as a ` +
    `${professionLabel(profile.profession).toLowerCase()}, with strengths in ` +
    `${profile.skills.slice(0, 3).join(", ")}. ` +
    `I am available ${AVAILABILITY_PHRASE[profile.availability]} and open to ${job.workMode} work.`
  );
}

/**
 * Builds believable interview answers that reference the job's listed skills
 * verbatim (so the rule-based report can quote real evidence). `covered`
 * controls how many listed skills the answers actually evidence — lower values
 * seed a report with honest gaps instead of a suspicious perfect score.
 */
function interviewAnswers(
  job: Job,
  profile: CandidateProfile,
  questions: InterviewQuestion[],
  covered: number,
): string[] {
  let skillIndex = 0;
  return questions.map((question) => {
    const category = question.category;
    if (category === "skill") {
      const skillNo = skillIndex;
      skillIndex += 1;
      const skill = job.skills[skillNo];
      if (skill && skillNo < covered) {
        return (
          `In my current work I use ${skill} regularly. One example: I planned and ran ` +
          `a piece of work where ${skill.toLowerCase()} made a measurable difference to the ` +
          `outcome, and I documented the process so colleagues could repeat it without my help.`
        );
      }
      return (
        `That requirement comes up in our workflow as well. I follow the documented ` +
        `procedure, check the result with a colleague before sign-off and note anything ` +
        `that could be improved next time.`
      );
    }
    switch (category) {
      case "motivation":
        return (
          `I am interested in the ${job.title} role in ${job.city} because it lines up with ` +
          `my ${profile.yearsExperience} years of work as a ` +
          `${professionLabel(profile.profession).toLowerCase()}. In the first few months I ` +
          `would take ownership of the core duties, learn how your team works and start ` +
          `contributing independently.`
        );
      case "experience":
        return (
          `The role asks for around ${job.minExperienceYears} years and I have ` +
          `${profile.yearsExperience} years behind me, so the core of it matches. The area I ` +
          `would need support in initially is any local process or compliance detail ` +
          `specific to ${job.city}.`
        );
      case "situational":
        return (
          `In my first week I would clarify the goal and the deadline with my lead, check ` +
          `our standard procedure for similar tasks, ask an experienced colleague to review ` +
          `before I proceed, and report progress back the same day.`
        );
      case "availability":
        return (
          `I can start within a month with no notice-period constraints, and I am ` +
          `comfortable working ${job.workMode} from ${job.city}.`
        );
      case "reflection":
        return covered >= job.skills.length && job.skills[3]
          ? (
              `Right now I am actively improving ${job.skills[3]} — I take on harder cases, ` +
              `ask for feedback after each one and write down what I would do differently.`
            )
          : (
              `Right now I am improving how I document my work: I review my notes after ` +
              `each task and ask for feedback so the record is clear for whoever picks it up next.`
            );
      default:
        return "I would approach it methodically, ask questions early and share progress with the team.";
    }
  });
}

const DEMO_PASSWORD = "Demo#12345";

/**
 * Seeds sample data exactly once (guarded by the presence of any job record).
 * Safe to call on every process start.
 */
export function seedDemoData(store: WorkHopStore): void {
  if (store.listJobs({ status: "all", limit: 1 }).length > 0) return;

  // --- Demo candidates ----------------------------------------------------
  const candidateIds = new Map<string, string>();
  const profiles = new Map<string, CandidateProfile>();
  for (const c of CANDIDATES) {
    const user = store.createUser({
      email: c.email,
      passwordHash: hashPassword(DEMO_PASSWORD),
      role: "candidate",
    });
    const city = findCityById(c.cityId)!;
    const profile = store.upsertCandidateProfile(user.id, {
      fullName: c.fullName,
      profession: c.profession,
      experienceLevel: c.level,
      yearsExperience: c.years,
      currentCity: city.name,
      currentGeo: { lat: city.lat, lng: city.lng },
      preferredLocation: city.name,
      preferredGeo: { lat: city.lat, lng: city.lng },
      headline: c.headline,
      bio: c.bio,
      skills: c.skills,
      qualifications: c.qualifications,
      employmentTypes: c.employmentTypes,
      workModes: c.workModes,
      minSalary: c.minSalary,
      availability: c.availability,
      aiInterviewConsent: c.interviewConsent ?? false,
      onboardingComplete: true,
      profileVisibility: "employers",
    });
    candidateIds.set(c.email, user.id);
    profiles.set(c.email, profile);
    store.createNotification({
      userId: user.id,
      type: "welcome",
      title: "Welcome to WorkHop",
      body: `Your demo profile is ready, ${c.fullName.split(" ")[0]} — the map opens on the Ludhiana demo hub.`,
      link: "/map",
    });
  }

  // --- Demo employer ------------------------------------------------------
  const employer = store.createUser({
    email: "ravi@workhop.dev",
    passwordHash: hashPassword(DEMO_PASSWORD),
    role: "employer",
  });
  const northwind = COMPANIES.find((c) => c.key === "northwind")!;
  const nwCity = findCityById(northwind.cityId)!;
  const company = store.createCompany({
    ownerUserId: employer.id,
    name: northwind.name,
    legalName: "Northwind Labs Private Limited",
    description: northwind.description,
    website: northwind.website,
    industry: northwind.industry,
    size: northwind.size,
    city: nwCity.name,
    country: nwCity.country,
    lat: nwCity.lat,
    lng: nwCity.lng,
    isSample: true,
  });
  store.upsertEmployerProfile(employer.id, {
    fullName: "Ravi Menon",
    jobTitle: "Head of Talent",
    companyId: company.id,
  });

  // --- Sample companies + listings ---------------------------------------
  const companyIds = new Map<string, string>();
  for (const c of COMPANIES) {
    if (c.key === "northwind") {
      companyIds.set(c.key, company.id);
      continue;
    }
    const city = findCityById(c.cityId)!;
    const created = store.createCompany({
      ownerUserId: employer.id,
      name: c.name,
      legalName: c.name,
      description: c.description,
      website: c.website,
      industry: c.industry,
      size: c.size,
      city: city.name,
      country: city.country,
      lat: city.lat,
      lng: city.lng,
      isSample: true,
    });
    companyIds.set(c.key, created.id);
  }

  const jobsByTitle = new Map<string, Job>();
  for (const job of JOBS) {
    const city = findCityById(job.cityId)!;
    const meta = COMPANIES.find((c) => c.key === job.company)!;
    // Scatter each listing around its city centroid so clusters can expand into
    // distinct pins. The "Anywhere (Remote)" sentinel is left untouched — it is
    // a placeholder, not a place, and the map never draws it anyway.
    const offset = city.country === "Remote" ? { dLat: 0, dLng: 0 } : scatterFor(job.title);
    const created = store.createJob({
      companyId: companyIds.get(job.company)!,
      createdBy: employer.id,
      title: job.title,
      profession: job.profession,
      description:
        `${job.summary} ${meta.name} is a sample employer created to demonstrate WorkHop's ` +
        `map-based discovery. Sample listing — not a live vacancy.`,
      responsibilities: responsibilitiesFor(job.title, job.skills, city.name),
      requirements: requirementsFor(job.level, job.yrs, job.skills, job.mode, city.name),
      skills: job.skills,
      experienceLevel: job.level,
      minExperienceYears: job.yrs,
      employmentType: job.type,
      workMode: job.mode,
      city: city.name,
      region: city.region,
      country: city.country,
      lat: city.lat + offset.dLat,
      lng: city.lng + offset.dLng,
      salaryMin: job.sal?.[0] ?? null,
      salaryMax: job.sal?.[1] ?? null,
      currency: "INR",
      salaryPeriod: "year",
      openings: job.openings ?? 1,
      status: "published",
      interviewEnabled: job.interview ?? true,
      applicationDeadline: null,
      isSample: true,
    });
    jobsByTitle.set(job.title, created);
  }

  // --- Seeded applications ------------------------------------------------
  const applicationKeys = new Map<string, Application>();
  const keyOf = (candidate: string, jobTitle: string) => `${candidate}|${jobTitle}`;

  for (const spec of APPLICATIONS) {
    const profile = profiles.get(spec.candidate);
    const job = jobsByTitle.get(spec.jobTitle);
    if (!profile || !job) {
      throw new Error(`seed: unknown application target ${spec.candidate} → ${spec.jobTitle}`);
    }
    const match = scoreJob(profile, job, profile.currentGeo);
    const application = store.createApplication({
      jobId: job.id,
      candidateUserId: profile.userId,
      coverLetter: coverLetterFor(profile, job, spec.why),
      matchScore: match.score,
      matchSummary: match.summary,
    });
    applicationKeys.set(keyOf(spec.candidate, spec.jobTitle), application);

    let from: ApplicationStatus = "submitted";
    for (const to of STATUS_CHAIN[spec.status]) {
      store.updateApplication(application.id, { status: to });
      if (to !== "submitted") {
        store.addApplicationEvent({
          applicationId: application.id,
          fromStatus: from,
          toStatus: to,
          actorUserId: to === "withdrawn" ? profile.userId : employer.id,
          note: EVENT_NOTES[to],
        });
      }
      from = to;
    }

    store.createNotification({
      userId: employer.id,
      type: "application_received",
      title: "New application",
      body: `${profile.fullName} applied for ${job.title}.`,
      link: `/employer/applicants?job=${job.id}`,
    });
    if (spec.status !== "submitted") {
      store.createNotification({
        userId: profile.userId,
        type: "application_status",
        title: "Application updated",
        body: `Your application for ${job.title} is now: ${APPLICATION_STATUS_LABELS[spec.status]}.`,
        link: `/applications?highlight=${application.id}`,
      });
    }
  }

  // --- Seeded interviews --------------------------------------------------
  for (const spec of INTERVIEW_SEEDS) {
    const profile = profiles.get(spec.candidate);
    const application = applicationKeys.get(keyOf(spec.candidate, spec.jobTitle));
    const job = jobsByTitle.get(spec.jobTitle);
    if (!profile || !application || !job) {
      throw new Error(`seed: unknown interview target ${spec.candidate} → ${spec.jobTitle}`);
    }

    const session = store.createInterviewSession({
      applicationId: application.id,
      jobId: job.id,
      candidateUserId: profile.userId,
      consentGiven: true,
    });
    const questions = store.createInterviewQuestions(
      session.id,
      buildInterviewQuestions(job, profile.fullName).map((q) => ({
        question: q.question,
        category: q.category,
      })),
    );
    const answers = interviewAnswers(
      job,
      profile,
      questions,
      spec.coveredSkills ?? job.skills.length,
    );

    if (spec.complete) {
      questions.forEach((question, index) => {
        store.saveInterviewAnswer(question.id, answers[index]);
      });
      const pairs: InterviewPair[] = questions.map((question, index) => ({
        question,
        answer: answers[index],
      }));
      const report = buildRuleBasedReport(job, pairs);
      store.saveInterviewReport(reportToStored(session.id, report, "rule-based"));
      store.updateInterviewSession(session.id, {
        status: "completed",
        completedAt: new Date().toISOString(),
        currentQuestion: questions.length,
      });
      store.createNotification({
        userId: employer.id,
        type: "interview_report",
        title: "Interview report ready",
        body: `${profile.fullName} completed the preliminary interview for ${job.title}.`,
        link: `/employer/applicants?job=${job.id}`,
      });
    } else {
      const saved = spec.savedAnswers ?? 0;
      questions.slice(0, saved).forEach((question, index) => {
        store.saveInterviewAnswer(question.id, answers[index]);
      });
      store.updateInterviewSession(session.id, { currentQuestion: saved });
      store.createNotification({
        userId: profile.userId,
        type: "interview_invited",
        title: "Interview invitation",
        body: `You have a preliminary interview in progress for ${job.title}.`,
        link: `/interview/${session.id}`,
      });
    }
  }

  // --- Seeded conversations ----------------------------------------------
  for (const spec of CONVERSATIONS) {
    const application = applicationKeys.get(keyOf(spec.candidate, spec.jobTitle));
    const job = jobsByTitle.get(spec.jobTitle);
    if (!application || !job) {
      throw new Error(`seed: unknown conversation target ${spec.candidate} → ${spec.jobTitle}`);
    }
    const conversation = store.getOrCreateConversation({
      jobId: job.id,
      applicationId: application.id,
      candidateUserId: application.candidateUserId,
      employerUserId: employer.id,
    });
    store.addMessage({
      conversationId: conversation.id,
      senderUserId: employer.id,
      body: spec.employerMsg,
    });
    store.addMessage({
      conversationId: conversation.id,
      senderUserId: application.candidateUserId,
      body: spec.candidateMsg,
    });
  }

  // --- Saved jobs ---------------------------------------------------------
  for (const spec of SAVED_JOBS) {
    const userId = candidateIds.get(spec.candidate);
    if (!userId) throw new Error(`seed: unknown candidate ${spec.candidate}`);
    for (const title of spec.titles) {
      const job = jobsByTitle.get(title);
      if (!job) throw new Error(`seed: unknown saved job ${title}`);
      store.saveJob(userId, job.id);
    }
  }

  // --- Career tasks -------------------------------------------------------
  for (const spec of CAREER_TASKS) {
    const userId = candidateIds.get(spec.candidate);
    if (!userId) throw new Error(`seed: unknown candidate ${spec.candidate}`);
    const task = store.createCareerTask({
      userId,
      skill: spec.skill,
      targetRole: spec.targetRole,
      activity: spec.activity,
      rationale: spec.rationale,
    });
    if (spec.status && spec.status !== "suggested") {
      store.updateCareerTask(task.id, {
        status: spec.status,
        evidence: spec.evidence ?? "",
      });
    }
  }
}

export { DEMO_PASSWORD };
