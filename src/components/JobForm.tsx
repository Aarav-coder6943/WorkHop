"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { useToast } from "@/components/Toaster";
import { LocationPicker, type CityOption } from "@/components/LocationPicker";
import { EmptyState, Field, LoadingBlock, Segmented, Spinner, Toggle } from "@/components/ui";
import { errorMessage, fetchJson, patchJson, postJson } from "@/lib/client";
import { EXPERIENCE_LABELS, EXPERIENCE_ORDER } from "@/lib/format";
import { PROFESSIONS, PROFESSION_CATEGORIES } from "@/lib/professions";
import type { EmploymentType, ExperienceLevel, Job, WorkMode } from "@/lib/types";

interface JobDetailResponse {
  found: boolean;
  job: Job;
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
const CURRENCIES = ["INR", "USD", "EUR", "GBP"] as const;
type Currency = (typeof CURRENCIES)[number];

interface FormState {
  title: string;
  profession: string;
  description: string;
  responsibilities: string;
  requirements: string;
  skills: string;
  experienceLevel: ExperienceLevel;
  minExperienceYears: string;
  employmentType: EmploymentType;
  workMode: WorkMode;
  salaryMin: string;
  salaryMax: string;
  currency: Currency;
  salaryPeriod: "year" | "month";
  openings: string;
  status: "draft" | "published";
  interviewEnabled: boolean;
  applicationDeadline: string;
}

const EMPTY_FORM: FormState = {
  title: "",
  profession: "nurse",
  description: "",
  responsibilities: "",
  requirements: "",
  skills: "",
  experienceLevel: "mid",
  minExperienceYears: "2",
  employmentType: "full_time",
  workMode: "onsite",
  salaryMin: "",
  salaryMax: "",
  currency: "INR",
  salaryPeriod: "year",
  openings: "1",
  status: "draft",
  interviewEnabled: true,
  applicationDeadline: "",
};

const lines = (value: string): string[] =>
  value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);

const splitList = (value: string): string[] =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

function formFromJob(job: Job): FormState {
  return {
    title: job.title,
    profession: job.profession,
    description: job.description,
    responsibilities: job.responsibilities.join("\n"),
    requirements: job.requirements.join("\n"),
    skills: job.skills.join(", "),
    experienceLevel: job.experienceLevel,
    minExperienceYears: String(job.minExperienceYears),
    employmentType: job.employmentType,
    workMode: job.workMode,
    salaryMin: job.salaryMin != null ? String(job.salaryMin) : "",
    salaryMax: job.salaryMax != null ? String(job.salaryMax) : "",
    currency: job.currency as Currency,
    salaryPeriod: job.salaryPeriod,
    openings: String(job.openings),
    status: job.status === "published" ? "published" : "draft",
    interviewEnabled: job.interviewEnabled,
    applicationDeadline: job.applicationDeadline ? job.applicationDeadline.slice(0, 10) : "",
  };
}

/**
 * Vacancy editor used for both creation (`/employer/new`) and editing
 * (`/employer/jobs/[id]/edit`). Lists are line/comma separated text areas so
 * employers are never stuck wrestling with dynamic array inputs.
 */
export default function JobForm({ jobId }: { jobId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const editing = Boolean(jobId);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [city, setCity] = useState<CityOption | null>(null);
  const [loaded, setLoaded] = useState(!editing);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [existingSample, setExistingSample] = useState(false);

  const load = useCallback(() => {
    if (!jobId) return Promise.resolve();
    return fetchJson<JobDetailResponse>(`/api/jobs/${jobId}`)
      .then((data) => {
        if (!data.found) throw new Error("Vacancy not found");
        setForm(formFromJob(data.job));
        setExistingSample(data.job.isSample);
        setCity({
          id: data.job.city.toLowerCase().replace(/\s+/g, "-"),
          label: `${data.job.city}, ${data.job.country}`,
          name: data.job.city,
          region: data.job.region,
          country: data.job.country,
          lat: data.job.geo.lat,
          lng: data.job.geo.lng,
        });
        setError(null);
      })
      .catch((err: unknown) => {
        setError(errorMessage(err, "Could not load this vacancy."));
      })
      .finally(() => setLoaded(true));
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  const validate = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (form.title.trim().length < 3) errors.title = "Title is too short (3+ characters)";
    if (form.description.trim().length < 20)
      errors.description = "Add a description of at least 20 characters";
    if (!editing && !city) errors.city = "Choose the job location";
    const min = form.salaryMin === "" ? null : Number(form.salaryMin);
    const max = form.salaryMax === "" ? null : Number(form.salaryMax);
    if (min != null && max != null && min > max)
      errors.salaryMax = "Minimum salary cannot exceed maximum";
    return errors;
  };

  const submit = async (status: "draft" | "published") => {
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast.push("Fix the highlighted fields", "error");
      return;
    }

    const body: Record<string, unknown> = {
      title: form.title.trim(),
      profession: form.profession,
      description: form.description.trim(),
      responsibilities: lines(form.responsibilities).slice(0, 12),
      requirements: lines(form.requirements).slice(0, 12),
      skills: splitList(form.skills).slice(0, 25),
      experienceLevel: form.experienceLevel,
      minExperienceYears: Number(form.minExperienceYears) || 0,
      employmentType: form.employmentType,
      workMode: form.workMode,
      salaryMin: form.salaryMin === "" ? null : Number(form.salaryMin),
      salaryMax: form.salaryMax === "" ? null : Number(form.salaryMax),
      currency: form.currency,
      salaryPeriod: form.salaryPeriod,
      openings: Math.max(1, Math.min(99, Number(form.openings) || 1)),
      status,
      interviewEnabled: form.interviewEnabled,
      applicationDeadline: form.applicationDeadline
        ? new Date(`${form.applicationDeadline}T23:59:59`).toISOString()
        : null,
    };
    if (city) {
      body.cityId = city.id;
      body.cityName = city.name;
    }

    setSaving(true);
    try {
      if (editing && jobId) {
        await patchJson<{ job: Job }>(`/api/jobs/${jobId}`, body);
        toast.push(
          status === "published" ? "Vacancy saved and live" : "Vacancy saved",
          "success",
        );
        await load();
      } else {
        const outcome = await postJson<{ job: Job }>("/api/jobs", body);
        toast.push(
          status === "published" ? "Vacancy published — it is live on the map" : "Draft saved",
          "success",
        );
        router.push(`/employer/jobs/${outcome.job.id}/edit`);
      }
    } catch (err) {
      toast.push(errorMessage(err, "Could not save the vacancy."), "error");
    } finally {
      setSaving(false);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Vacancy unavailable"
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
        <LoadingBlock label="Loading vacancy…" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold sm:text-2xl">
            {editing ? "Edit vacancy" : "Post a job"}
          </h1>
          {existingSample ? <span className="chip">Sample data</span> : null}
        </div>
        <p className="mt-1 text-sm text-ink-soft">
          Real vacancies only: a valid location, honest salary range and clear skill list. Every
          published listing appears as a single, labelled marker on the map.
        </p>
      </header>

      {/* Basics */}
      <section className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Role basics</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Job title" htmlFor="job-title" error={fieldErrors.title ?? null}>
            <input
              id="job-title"
              className="input"
              maxLength={140}
              placeholder="e.g. Registered Nurse — ICU"
              value={form.title}
              onChange={(event) => setForm((f) => ({ ...f, title: event.target.value }))}
            />
          </Field>
          <Field label="Profession" htmlFor="job-profession">
            <select
              id="job-profession"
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
        </div>
        <div className="mt-4">
          <Field
            label="Description"
            htmlFor="job-description"
            error={fieldErrors.description ?? null}
            hint="What the role is, who it suits, and what a normal week looks like. 20+ characters."
          >
            <textarea
              id="job-description"
              className="input min-h-32 resize-y"
              maxLength={5000}
              value={form.description}
              onChange={(event) => setForm((f) => ({ ...f, description: event.target.value }))}
            />
          </Field>
        </div>
      </section>

      {/* Details */}
      <section className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Responsibilities, requirements & skills</h2>
        <div className="mt-3 grid gap-4">
          <Field
            label="Responsibilities"
            htmlFor="responsibilities"
            hint="One per line (max 12)."
          >
            <textarea
              id="responsibilities"
              className="input min-h-24 resize-y"
              value={form.responsibilities}
              onChange={(event) => setForm((f) => ({ ...f, responsibilities: event.target.value }))}
              placeholder={"Assess patients on the ward\nHand over at shift change"}
            />
          </Field>
          <Field label="Requirements" htmlFor="requirements" hint="One per line (max 12).">
            <textarea
              id="requirements"
              className="input min-h-24 resize-y"
              value={form.requirements}
              onChange={(event) => setForm((f) => ({ ...f, requirements: event.target.value }))}
              placeholder={"Valid nursing registration\n2+ years ward experience"}
            />
          </Field>
          <Field
            label="Skills"
            htmlFor="job-skills"
            hint="Comma separated (max 25). These drive the skills part of each candidate's match score."
          >
            <input
              id="job-skills"
              className="input"
              value={form.skills}
              onChange={(event) => setForm((f) => ({ ...f, skills: event.target.value }))}
              placeholder="Patient care, Triage, Electronic records"
            />
          </Field>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Experience level" htmlFor="job-level">
            <select
              id="job-level"
              className="input"
              value={form.experienceLevel}
              onChange={(event) =>
                setForm((f) => ({
                  ...f,
                  experienceLevel: event.target.value as ExperienceLevel,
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
          <Field label="Minimum years of experience" htmlFor="job-years">
            <input
              id="job-years"
              type="number"
              min={0}
              max={40}
              className="input"
              value={form.minExperienceYears}
              onChange={(event) => setForm((f) => ({ ...f, minExperienceYears: event.target.value }))}
            />
          </Field>
          <Field label="Employment type" htmlFor="job-type">
            <select
              id="job-type"
              className="input"
              value={form.employmentType}
              onChange={(event) =>
                setForm((f) => ({ ...f, employmentType: event.target.value as EmploymentType }))
              }
            >
              {EMPLOYMENT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {EMPLOYMENT_LABELS[option]}
                </option>
              ))}
            </select>
          </Field>
          <div>
            <span className="label">Work mode</span>
            <div className="mt-1.5">
              <Segmented
                options={MODE_OPTIONS.map((mode) => ({ value: mode, label: MODE_LABELS[mode] }))}
                value={form.workMode}
                onChange={(next) => setForm((f) => ({ ...f, workMode: next }))}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Location */}
      <section className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Location</h2>
        <p className="mt-1 text-xs text-ink-faint">
          Chosen from the gazetteer so every marker has a real, valid coordinate. Remote roles
          still get a city (usually where the team is based).
        </p>
        <div className="mt-3">
          <LocationPicker
            label={editing ? "Job location (leave as-is to keep the current city)" : "Job location"}
            id="job-city"
            value={city}
            onChange={setCity}
          />
          {fieldErrors.city ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {fieldErrors.city}
            </p>
          ) : null}
        </div>
      </section>

      {/* Pay & openings */}
      <section className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Pay, openings & deadline</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Minimum salary" htmlFor="salary-min">
            <input
              id="salary-min"
              type="number"
              min={0}
              className="input"
              placeholder="e.g. 600000"
              value={form.salaryMin}
              onChange={(event) => setForm((f) => ({ ...f, salaryMin: event.target.value }))}
            />
          </Field>
          <Field label="Maximum salary" htmlFor="salary-max" error={fieldErrors.salaryMax ?? null}>
            <input
              id="salary-max"
              type="number"
              min={0}
              className="input"
              placeholder="e.g. 900000"
              value={form.salaryMax}
              onChange={(event) => setForm((f) => ({ ...f, salaryMax: event.target.value }))}
            />
          </Field>
          <Field label="Currency" htmlFor="currency">
            <select
              id="currency"
              className="input"
              value={form.currency}
              onChange={(event) => setForm((f) => ({ ...f, currency: event.target.value as Currency }))}
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </Field>
          <div>
            <span className="label">Pay period</span>
            <div className="mt-1.5">
              <Segmented
                options={[
                  { value: "year" as const, label: "Per year" },
                  { value: "month" as const, label: "Per month" },
                ]}
                value={form.salaryPeriod}
                onChange={(next) => setForm((f) => ({ ...f, salaryPeriod: next }))}
              />
            </div>
          </div>
          <Field label="Openings" htmlFor="openings" hint="How many people you are hiring.">
            <input
              id="openings"
              type="number"
              min={1}
              max={99}
              className="input"
              value={form.openings}
              onChange={(event) => setForm((f) => ({ ...f, openings: event.target.value }))}
            />
          </Field>
          <Field label="Application deadline (optional)" htmlFor="deadline">
            <input
              id="deadline"
              type="date"
              className="input"
              value={form.applicationDeadline}
              onChange={(event) => setForm((f) => ({ ...f, applicationDeadline: event.target.value }))}
            />
          </Field>
        </div>
      </section>

      {/* Interview & publish */}
      <section className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">AI preliminary interview</h2>
        <div className="mt-3">
          <Toggle
            checked={form.interviewEnabled}
            onChange={(next) => setForm((f) => ({ ...f, interviewEnabled: next }))}
            label="Allow text-based preliminary interviews"
            description="Candidates opt in with explicit consent, answer job-related questions only, and receive an advisory report that quotes their own answers. No protected characteristics are ever assessed."
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void submit("published")}
            disabled={saving}
          >
            {saving ? <Spinner /> : null} {editing ? "Save & publish" : "Publish vacancy"}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => void submit("draft")}
            disabled={saving}
          >
            Save as draft
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => router.push("/employer")}>
            Cancel
          </button>
        </div>
        <p className="mt-2 text-xs text-ink-faint">
          Drafts are visible only to you. Publishing puts the marker on the map immediately.
        </p>
      </section>
    </div>
  );
}
