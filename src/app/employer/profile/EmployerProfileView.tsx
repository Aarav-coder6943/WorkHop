"use client";

import { useCallback, useEffect, useState } from "react";

import { useToast } from "@/components/Toaster";
import { EmptyState, Field, LoadingBlock, SampleBadge, Spinner } from "@/components/ui";
import { errorMessage, fetchJson, patchJson } from "@/lib/client";
import { formatDate } from "@/lib/format";
import type { Company, EmployerProfile, Role, User } from "@/lib/types";

interface EmployerProfileResponse {
  user: User;
  employer: EmployerProfile | null;
  company: Company | null;
  role: Role;
}

interface FormState {
  fullName: string;
  jobTitle: string;
  name: string;
  legalName: string;
  description: string;
  website: string;
  industry: string;
  size: string;
  city: string;
  country: string;
}

const EMPTY: FormState = {
  fullName: "",
  jobTitle: "",
  name: "",
  legalName: "",
  description: "",
  website: "",
  industry: "",
  size: "",
  city: "",
  country: "India",
};

const VERIFICATION_LABELS: Record<Company["verificationStatus"], string> = {
  unverified: "Unverified",
  pending: "Verification pending",
  verified: "Verified company",
};

export default function EmployerProfileView({
  email,
  memberSince,
}: {
  email: string;
  memberSince: string;
}) {
  const toast = useToast();
  const [company, setCompany] = useState<Company | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);

  const apply = useCallback((employer: EmployerProfile | null, next: Company | null) => {
    setCompany(next);
    setForm({
      fullName: employer?.fullName ?? "",
      jobTitle: employer?.jobTitle ?? "",
      name: next?.name ?? "",
      legalName: next?.legalName ?? "",
      description: next?.description ?? "",
      website: next?.website ?? "",
      industry: next?.industry ?? "",
      size: next?.size ?? "",
      city: next?.city ?? "",
      country: next?.country ?? "India",
    });
  }, []);

  const load = useCallback(
    () =>
      fetchJson<EmployerProfileResponse>("/api/profile/employer")
        .then((data) => {
          apply(data.employer, data.company);
          setError(null);
        })
        .catch((err: unknown) => {
          setError(errorMessage(err, "Could not load your company profile."));
        })
        .finally(() => setLoaded(true)),
    [apply],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      await patchJson<{ employer: EmployerProfile; company: Company | null }>(
        "/api/profile/employer",
        {
          profile: { fullName: form.fullName.trim(), jobTitle: form.jobTitle.trim() },
          company: {
            name: form.name.trim(),
            legalName: form.legalName.trim(),
            description: form.description.trim(),
            website: form.website.trim(),
            industry: form.industry.trim(),
            size: form.size.trim(),
            city: form.city.trim(),
            country: form.country.trim(),
          },
        },
      );
      toast.push("Company profile saved", "success");
      await load();
    } catch (err) {
      toast.push(errorMessage(err, "Could not save your company profile."), "error");
    } finally {
      setSaving(false);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Company profile unavailable"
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
        <LoadingBlock label="Loading company profile…" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold sm:text-2xl">Company profile</h1>
          {company?.isSample ? <SampleBadge /> : null}
        </div>
        <p className="mt-1 text-sm text-ink-soft">
          Candidates see this name and description on every vacancy you post.
        </p>
      </header>

      <div className="panel mt-4 flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="text-sm font-semibold">{form.name || "Unnamed company"}</p>
          <p className="text-sm text-ink-soft">
            {email} · {form.jobTitle || "Employer"}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-faint">
          {company ? (
            <span className="chip">{VERIFICATION_LABELS[company.verificationStatus]}</span>
          ) : null}
          <span>Account created {formatDate(memberSince)}</span>
        </div>
      </div>

      {/* Contact person */}
      <section className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Contact person</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="emp-name">
            <input
              id="emp-name"
              className="input"
              maxLength={120}
              value={form.fullName}
              onChange={(event) => setForm((f) => ({ ...f, fullName: event.target.value }))}
            />
          </Field>
          <Field label="Job title" htmlFor="job-title" hint="e.g. Hiring manager">
            <input
              id="job-title"
              className="input"
              maxLength={120}
              value={form.jobTitle}
              onChange={(event) => setForm((f) => ({ ...f, jobTitle: event.target.value }))}
            />
          </Field>
        </div>
      </section>

      {/* Company */}
      <section className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Company</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Company name" htmlFor="company-name">
            <input
              id="company-name"
              className="input"
              maxLength={160}
              value={form.name}
              onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))}
            />
          </Field>
          <Field label="Legal name" htmlFor="legal-name">
            <input
              id="legal-name"
              className="input"
              maxLength={200}
              value={form.legalName}
              onChange={(event) => setForm((f) => ({ ...f, legalName: event.target.value }))}
            />
          </Field>
          <Field label="Industry" htmlFor="industry">
            <input
              id="industry"
              className="input"
              maxLength={120}
              placeholder="e.g. Hospitals & healthcare"
              value={form.industry}
              onChange={(event) => setForm((f) => ({ ...f, industry: event.target.value }))}
            />
          </Field>
          <Field label="Company size" htmlFor="size">
            <input
              id="size"
              className="input"
              maxLength={60}
              placeholder="e.g. 200–500 employees"
              value={form.size}
              onChange={(event) => setForm((f) => ({ ...f, size: event.target.value }))}
            />
          </Field>
          <Field label="Website" htmlFor="website">
            <input
              id="website"
              className="input"
              maxLength={300}
              placeholder="https://…"
              value={form.website}
              onChange={(event) => setForm((f) => ({ ...f, website: event.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="City" htmlFor="city">
              <input
                id="city"
                className="input"
                maxLength={160}
                value={form.city}
                onChange={(event) => setForm((f) => ({ ...f, city: event.target.value }))}
              />
            </Field>
            <Field label="Country" htmlFor="country">
              <input
                id="country"
                className="input"
                maxLength={120}
                value={form.country}
                onChange={(event) => setForm((f) => ({ ...f, country: event.target.value }))}
              />
            </Field>
          </div>
        </div>
        <div className="mt-4">
          <Field
            label="About the company"
            htmlFor="company-description"
            hint="Shown on every vacancy. Max 3000 characters."
          >
            <textarea
              id="company-description"
              className="input min-h-28 resize-y"
              maxLength={3000}
              value={form.description}
              onChange={(event) => setForm((f) => ({ ...f, description: event.target.value }))}
            />
          </Field>
        </div>

        <div className="mt-4 border-t border-line pt-4">
          <button className="btn btn-primary" onClick={() => void save()} disabled={saving}>
            {saving ? (
              <>
                <Spinner /> Saving…
              </>
            ) : (
              "Save company profile"
            )}
          </button>
        </div>
      </section>

      <p className="mt-4 text-center text-xs text-ink-faint">
        Vacancies you post are labelled with this company name. Sample data — if any — is marked
        everywhere it appears.
      </p>
    </div>
  );
}
