"use client";

import { useCallback, useEffect, useState } from "react";

import { useToast } from "@/components/Toaster";
import { LocationPicker, type CityOption } from "@/components/LocationPicker";
import {
  EmptyState,
  Field,
  LoadingBlock,
  Spinner,
  Toggle,
} from "@/components/ui";
import { errorMessage, fetchJson, patchJson } from "@/lib/client";
import { EXPERIENCE_LABELS, EXPERIENCE_ORDER, formatDate } from "@/lib/format";
import {
  PROFESSIONS,
  PROFESSION_CATEGORIES,
  getProfession,
} from "@/lib/professions";
import type {
  CandidateProfile,
  EmploymentType,
  Qualification,
  Role,
  User,
  WorkMode,
} from "@/lib/types";

interface ProfileResponse {
  user: User;
  profile: CandidateProfile | null;
  role: Role;
}

const EMPLOYMENT_OPTIONS: EmploymentType[] = [
  "full_time",
  "part_time",
  "contract",
  "internship",
  "freelance",
];
const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  internship: "Internship",
  freelance: "Freelance",
};
const MODE_OPTIONS: WorkMode[] = ["remote", "hybrid", "onsite"];
const MODE_LABELS: Record<WorkMode, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
};
const AVAILABILITY_LABELS: Record<CandidateProfile["availability"], string> = {
  immediate: "Immediate",
  within_month: "Within a month",
  within_quarter: "Within a quarter",
  open: "Open to offers",
};
const VISIBILITY_LABELS: Record<CandidateProfile["profileVisibility"], string> = {
  hidden: "Hidden — only you see it",
  employers: "Visible to employers",
  all: "Visible to everyone",
};

function cityOption(profile: CandidateProfile | null): CityOption | null {
  if (!profile?.currentCity) return null;
  return {
    id: profile.currentCity.toLowerCase().replace(/\s+/g, "-"),
    label: profile.currentCity,
    name: profile.currentCity,
    region: "",
    country: "",
    lat: profile.currentGeo?.lat ?? 0,
    lng: profile.currentGeo?.lng ?? 0,
  };
}

interface FormState {
  fullName: string;
  profession: string;
  experienceLevel: CandidateProfile["experienceLevel"];
  yearsExperience: number;
  headline: string;
  bio: string;
  skills: string[];
  qualifications: Qualification[];
  employmentTypes: EmploymentType[];
  workModes: WorkMode[];
  minSalary: string;
  availability: CandidateProfile["availability"];
  resumeUrl: string;
  portfolioUrl: string;
  profileVisibility: CandidateProfile["profileVisibility"];
  aiInterviewConsent: boolean;
}

const EMPTY_FORM: FormState = {
  fullName: "",
  profession: "nurse",
  experienceLevel: "entry",
  yearsExperience: 0,
  headline: "",
  bio: "",
  skills: [],
  qualifications: [],
  employmentTypes: ["full_time"],
  workModes: ["onsite"],
  minSalary: "",
  availability: "open",
  resumeUrl: "",
  portfolioUrl: "",
  profileVisibility: "employers",
  aiInterviewConsent: false,
};

export default function ProfileView({
  email,
  memberSince,
}: {
  email: string;
  memberSince: string;
}) {
  const toast = useToast();
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [currentCity, setCurrentCity] = useState<CityOption | null>(null);
  const [preferredLocation, setPreferredLocation] = useState("");
  const [locationDirty, setLocationDirty] = useState(false);
  const [skillDraft, setSkillDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const applyProfile = useCallback((next: CandidateProfile | null) => {
    setProfile(next);
    setForm({
      fullName: next?.fullName ?? "",
      profession: next?.profession ?? "nurse",
      experienceLevel: next?.experienceLevel ?? "entry",
      yearsExperience: next?.yearsExperience ?? 0,
      headline: next?.headline ?? "",
      bio: next?.bio ?? "",
      skills: next?.skills ?? [],
      qualifications: next?.qualifications ?? [],
      employmentTypes: next?.employmentTypes?.length ? next.employmentTypes : ["full_time"],
      workModes: next?.workModes?.length ? next.workModes : ["onsite"],
      minSalary: next?.minSalary != null ? String(next.minSalary) : "",
      availability: next?.availability ?? "open",
      resumeUrl: next?.resumeUrl ?? "",
      portfolioUrl: next?.portfolioUrl ?? "",
      profileVisibility: next?.profileVisibility ?? "employers",
      aiInterviewConsent: next?.aiInterviewConsent ?? false,
    });
    setCurrentCity(cityOption(next));
    setPreferredLocation(next?.preferredLocation ?? "");
    setLocationDirty(false);
  }, []);

  const load = useCallback(
    () =>
      fetchJson<ProfileResponse>("/api/profile")
        .then((data) => {
          applyProfile(data.profile);
          setError(null);
        })
        .catch((err: unknown) => {
          setError(errorMessage(err, "Could not load your profile."));
        })
        .finally(() => setLoaded(true)),
    [applyProfile],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const addSkill = () => {
    const skill = skillDraft.trim();
    if (!skill) return;
    if (form.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
      setSkillDraft("");
      return;
    }
    setForm((f) => ({ ...f, skills: [...f.skills, skill].slice(0, 40) }));
    setSkillDraft("");
  };

  const save = async () => {
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        fullName: form.fullName.trim(),
        profession: form.profession,
        experienceLevel: form.experienceLevel,
        yearsExperience: form.yearsExperience,
        headline: form.headline.trim(),
        bio: form.bio.trim(),
        skills: form.skills,
        qualifications: form.qualifications,
        employmentTypes: form.employmentTypes,
        workModes: form.workModes,
        minSalary: form.minSalary === "" ? null : Number(form.minSalary),
        availability: form.availability,
        resumeUrl: form.resumeUrl.trim(),
        portfolioUrl: form.portfolioUrl.trim(),
        profileVisibility: form.profileVisibility,
        aiInterviewConsent: form.aiInterviewConsent,
        preferredLocation: preferredLocation.trim(),
        onboardingComplete: true,
      };
      if (currentCity) {
        body.currentCity = currentCity.label;
        body.currentGeo = locationDirty
          ? { lat: currentCity.lat, lng: currentCity.lng }
          : (profile?.currentGeo ?? null);
      }
      const outcome = await patchJson<{ profile: CandidateProfile }>("/api/profile", body);
      applyProfile(outcome.profile);
      toast.push("Profile saved", "success");
    } catch (err) {
      toast.push(errorMessage(err, "Could not save your profile."), "error");
    } finally {
      setSaving(false);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Profile unavailable"
            body={error}
            action={
              <button className="btn btn-primary" onClick={() => void load()}>
                Try again
              </button>
            }
          />
        </div>
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <LoadingBlock label="Loading your profile…" />
      </div>
    );
  }

  const profession = getProfession(form.profession);

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
      <header>
        <h1 className="text-xl font-semibold sm:text-2xl">Your profile</h1>
        <p className="mt-1 text-sm text-ink-soft">
          This is what employers see alongside your applications. Match scores are computed from
          these facts — never from personal characteristics.
        </p>
      </header>

      {/* Account */}
      <div className="panel mt-4 flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="text-sm font-semibold">{form.fullName || "Unnamed candidate"}</p>
          <p className="text-sm text-ink-soft">{email}</p>
        </div>
        <span className="text-xs text-ink-faint">Member since {formatDate(memberSince)}</span>
      </div>

      {/* Identity */}
      <section className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Identity & headline</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="full-name">
            <input
              id="full-name"
              className="input"
              maxLength={120}
              value={form.fullName}
              onChange={(event) => setForm((f) => ({ ...f, fullName: event.target.value }))}
            />
          </Field>
          <Field label="Headline" htmlFor="headline" hint="One line, e.g. “ICU nurse, 6 yrs”">
            <input
              id="headline"
              className="input"
              maxLength={180}
              value={form.headline}
              onChange={(event) => setForm((f) => ({ ...f, headline: event.target.value }))}
            />
          </Field>
        </div>
        <div className="mt-4">
          <Field label="About you" htmlFor="bio" hint="Max 3000 characters. Focus on work you have done.">
            <textarea
              id="bio"
              className="input min-h-28 resize-y"
              maxLength={3000}
              value={form.bio}
              onChange={(event) => setForm((f) => ({ ...f, bio: event.target.value }))}
            />
          </Field>
        </div>
      </section>

      {/* Profession */}
      <section className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Profession & experience</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Profession" htmlFor="profession">
            <select
              id="profession"
              className="input"
              value={form.profession}
              onChange={(event) => setForm((f) => ({ ...f, profession: event.target.value }))}
            >
              {PROFESSION_CATEGORIES.map((category) => (
                <optgroup key={category} label={category}>
                  {PROFESSIONS.filter((p) => p.category === category).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.icon} {p.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="Experience level" htmlFor="experience-level">
            <select
              id="experience-level"
              className="input"
              value={form.experienceLevel}
              onChange={(event) =>
                setForm((f) => ({
                  ...f,
                  experienceLevel: event.target.value as FormState["experienceLevel"],
                }))
              }
            >
              {EXPERIENCE_ORDER.map((level) => (
                <option key={level} value={level}>
                  {EXPERIENCE_LABELS[level]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Years of experience" htmlFor="years">
            <input
              id="years"
              type="number"
              min={0}
              max={50}
              className="input"
              value={form.yearsExperience}
              onChange={(event) =>
                setForm((f) => ({ ...f, yearsExperience: Number(event.target.value) || 0 }))
              }
            />
          </Field>
          <Field label="Minimum salary expected (per year)" htmlFor="min-salary">
            <input
              id="min-salary"
              type="number"
              min={0}
              className="input"
              placeholder="e.g. 600000"
              value={form.minSalary}
              onChange={(event) => setForm((f) => ({ ...f, minSalary: event.target.value }))}
            />
          </Field>
        </div>

        <div className="mt-4">
          <span className="label">Skills</span>
          <div className="mt-1.5 flex gap-2">
            <input
              className="input"
              placeholder="Add a skill and press Enter"
              maxLength={60}
              value={skillDraft}
              onChange={(event) => setSkillDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addSkill();
                }
              }}
            />
            <button type="button" className="btn btn-ghost" onClick={addSkill}>
              Add
            </button>
          </div>
          {form.skills.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {form.skills.map((skill) => (
                <span key={skill} className="chip" data-active="true">
                  {skill}
                  <button
                    type="button"
                    aria-label={`Remove ${skill}`}
                    className="ml-1 text-ink-faint hover:text-danger"
                    onClick={() =>
                      setForm((f) => ({ ...f, skills: f.skills.filter((s) => s !== skill) }))
                    }
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-ink-faint">
              Skills drive the 25-point skills component of your match score.
            </p>
          )}
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <div>
            <span className="label">Employment types you want</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {EMPLOYMENT_OPTIONS.map((option) => {
                const active = form.employmentTypes.includes(option);
                return (
                  <button
                    key={option}
                    type="button"
                    className="chip"
                    data-active={active ? "true" : undefined}
                    aria-pressed={active}
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        employmentTypes: active
                          ? f.employmentTypes.filter((t) => t !== option)
                          : [...f.employmentTypes, option],
                      }))
                    }
                  >
                    {EMPLOYMENT_LABELS[option]}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <span className="label">Work modes</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {MODE_OPTIONS.map((option) => {
                const active = form.workModes.includes(option);
                return (
                  <button
                    key={option}
                    type="button"
                    className="chip"
                    data-active={active ? "true" : undefined}
                    aria-pressed={active}
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        workModes: active
                          ? f.workModes.filter((m) => m !== option)
                          : [...f.workModes, option],
                      }))
                    }
                  >
                    {MODE_LABELS[option]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Qualifications */}
      <section className="panel mt-4 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Qualifications</h2>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() =>
              setForm((f) => ({
                ...f,
                qualifications: [...f.qualifications, { title: "", institution: "", year: "" }],
              }))
            }
          >
            + Add
          </button>
        </div>
        {form.qualifications.length === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">
            Degrees, diplomas or certifications. This contributes a small transparency signal to
            your match score.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {form.qualifications.map((qualification, index) => (
              <li key={index} className="grid gap-2 rounded-xl bg-surface-muted p-3 sm:grid-cols-[1fr_1fr_6rem_auto]">
                <input
                  className="input"
                  placeholder="Title (e.g. BSc Nursing)"
                  maxLength={140}
                  value={qualification.title}
                  onChange={(event) =>
                    setForm((f) => {
                      const next = [...f.qualifications];
                      next[index] = { ...next[index]!, title: event.target.value };
                      return { ...f, qualifications: next };
                    })
                  }
                />
                <input
                  className="input"
                  placeholder="Institution"
                  maxLength={140}
                  value={qualification.institution}
                  onChange={(event) =>
                    setForm((f) => {
                      const next = [...f.qualifications];
                      next[index] = { ...next[index]!, institution: event.target.value };
                      return { ...f, qualifications: next };
                    })
                  }
                />
                <input
                  className="input"
                  placeholder="Year"
                  maxLength={12}
                  value={qualification.year}
                  onChange={(event) =>
                    setForm((f) => {
                      const next = [...f.qualifications];
                      next[index] = { ...next[index]!, year: event.target.value };
                      return { ...f, qualifications: next };
                    })
                  }
                />
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      qualifications: f.qualifications.filter((_, i) => i !== index),
                    }))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Location & availability */}
      <section className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Location & availability</h2>
        <p className="mt-1 text-xs text-ink-faint">
          Locations are stored at city granularity only — your exact address is never collected or
          shown to employers.
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <LocationPicker
            label="Current city"
            id="current-city"
            value={currentCity}
            onChange={(city) => {
              setCurrentCity(city);
              setLocationDirty(true);
            }}
          />
          <Field label="Preferred location (free text)" htmlFor="preferred">
            <input
              id="preferred"
              className="input"
              maxLength={160}
              placeholder="e.g. Bengaluru or Remote"
              value={preferredLocation}
              onChange={(event) => setPreferredLocation(event.target.value)}
            />
          </Field>
          <Field label="Availability" htmlFor="availability">
            <select
              id="availability"
              className="input"
              value={form.availability}
              onChange={(event) =>
                setForm((f) => ({
                  ...f,
                  availability: event.target.value as FormState["availability"],
                }))
              }
            >
              {(Object.keys(AVAILABILITY_LABELS) as Array<CandidateProfile["availability"]>).map(
                (key) => (
                  <option key={key} value={key}>
                    {AVAILABILITY_LABELS[key]}
                  </option>
                ),
              )}
            </select>
          </Field>
          <Field label="Profile visibility" htmlFor="visibility">
            <select
              id="visibility"
              className="input"
              value={form.profileVisibility}
              onChange={(event) =>
                setForm((f) => ({
                  ...f,
                  profileVisibility: event.target.value as FormState["profileVisibility"],
                }))
              }
            >
              {(Object.keys(VISIBILITY_LABELS) as Array<CandidateProfile["profileVisibility"]>).map(
                (key) => (
                  <option key={key} value={key}>
                    {VISIBILITY_LABELS[key]}
                  </option>
                ),
              )}
            </select>
          </Field>
        </div>
      </section>

      {/* Links & consent */}
      <section className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Links, consent & account</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Résumé URL" htmlFor="resume-url" hint="Link to a hosted résumé (PDF or portfolio page).">
            <input
              id="resume-url"
              className="input"
              maxLength={300}
              placeholder="https://…"
              value={form.resumeUrl}
              onChange={(event) => setForm((f) => ({ ...f, resumeUrl: event.target.value }))}
            />
          </Field>
          <Field label="Portfolio URL" htmlFor="portfolio-url">
            <input
              id="portfolio-url"
              className="input"
              maxLength={300}
              placeholder="https://…"
              value={form.portfolioUrl}
              onChange={(event) => setForm((f) => ({ ...f, portfolioUrl: event.target.value }))}
            />
          </Field>
        </div>

        <div className="mt-4 space-y-4">
          <Toggle
            checked={form.aiInterviewConsent}
            onChange={(next) => setForm((f) => ({ ...f, aiInterviewConsent: next }))}
            label="Consent to AI preliminary text interviews"
            description="Job-related questions only, evidence quoted from your own answers, advisory report for the employer. You can withdraw an application at any time. No protected characteristics are ever assessed."
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <button className="btn btn-primary" onClick={() => void save()} disabled={saving}>
            {saving ? (
              <>
                <Spinner /> Saving…
              </>
            ) : (
              "Save profile"
            )}
          </button>
          <span className="text-xs text-ink-faint">
            Profession: {profession ? `${profession.icon} ${profession.label}` : "—"}
          </span>
        </div>
      </section>

      <p className="mt-4 text-center text-xs text-ink-faint">
        Your profile never appears to other candidates. Employers only see it for roles you apply
        to (unless you set visibility to “Visible to everyone”).
      </p>
    </div>
  );
}
