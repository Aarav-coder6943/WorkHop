"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useToast } from "@/components/Toaster";
import {
  EmptyState,
  LoadingBlock,
  ProfessionDot,
  SampleBadge,
  Spinner,
} from "@/components/ui";
import { errorMessage, fetchJson, patchJson } from "@/lib/client";
import {
  EMPLOYMENT_TYPE_LABELS,
  WORK_MODE_LABELS,
  formatSalaryRange,
  pluralize,
} from "@/lib/format";
import type { Company, JobStatus } from "@/lib/types";

type Vacancy = {
  id: string;
  title: string;
  profession: string;
  companyName: string;
  city: string;
  country: string;
  status: JobStatus;
  employmentType: keyof typeof EMPLOYMENT_TYPE_LABELS;
  workMode: keyof typeof WORK_MODE_LABELS;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  salaryPeriod: "year" | "month";
  isSample: boolean;
  publishedAt: string | null;
  interviewEnabled: boolean;
  applicants: number;
  active: number;
  interviews: number;
  offers: number;
};

interface EmployerJobsResponse {
  jobs: Vacancy[];
  company: Company | null;
  /** Every company this employer owns (sample employers own the demo set). */
  companies?: Company[];
}

const STATUS_LABELS: Record<JobStatus, string> = {
  draft: "Draft",
  published: "Live",
  paused: "Paused",
  closed: "Closed",
};

export default function VacanciesView() {
  const toast = useToast();
  const [result, setResult] = useState<{
    data: EmployerJobsResponse | null;
    error: string | null;
  }>({ data: null, error: null });
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(
    () =>
      fetchJson<EmployerJobsResponse>("/api/employer/jobs")
        .then((data) => {
          setResult({ data, error: null });
        })
        .catch((err: unknown) => {
          setResult({ data: null, error: errorMessage(err, "Could not load your vacancies.") });
        }),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const setStatus = async (job: Vacancy, status: JobStatus) => {
    setBusyId(job.id);
    try {
      await patchJson(`/api/jobs/${job.id}`, { status });
      toast.push(`“${job.title}” is now ${STATUS_LABELS[status].toLowerCase()}`, "success");
      await load();
    } catch (err) {
      toast.push(errorMessage(err, "Could not update the vacancy."), "error");
    } finally {
      setBusyId(null);
    }
  };

  if (result.error) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Vacancies unavailable"
            body={result.error}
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

  const data = result.data;
  if (!data) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <LoadingBlock label="Loading your vacancies…" />
      </div>
    );
  }

  const totals = {
    live: data.jobs.filter((job) => job.status === "published").length,
    applicants: data.jobs.reduce((sum, job) => sum + job.applicants, 0),
    active: data.jobs.reduce((sum, job) => sum + job.active, 0),
    offers: data.jobs.reduce((sum, job) => sum + job.offers, 0),
  };

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">Your vacancies</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {data.company
              ? (data.companies?.length ?? 1) > 1
                ? `${data.company.name} + ${data.companies!.length - 1} more sample employers`
                : data.company.name
              : "Set up your company profile to start posting."}
          </p>
        </div>
        <Link href="/employer/new" className="btn btn-primary btn-sm">
          Post a job
        </Link>
      </header>

      {data.company ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Live vacancies", value: totals.live },
            { label: "Applicants", value: totals.applicants },
            { label: "Active pipeline", value: totals.active },
            { label: "Offers made", value: totals.offers },
          ].map((stat) => (
            <div key={stat.label} className="panel p-4">
              <p className="text-2xl font-semibold tabular-nums">{stat.value}</p>
              <p className="text-xs text-ink-soft">{stat.label}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel mt-4">
          <EmptyState
            title="Create your company profile first"
            body="Candidates see your company name on every vacancy. It takes a minute."
            action={
              <Link href="/employer/profile" className="btn btn-primary">
                Set up company profile
              </Link>
            }
          />
        </div>
      )}

      {data.company && data.jobs.length === 0 ? (
        <div className="panel mt-4">
          <EmptyState
            title="No vacancies yet"
            body="Post a real role with a clear location, salary range and skill list — candidates can only find you on the map with a valid location."
            icon={<span aria-hidden className="text-2xl">📋</span>}
            action={
              <Link href="/employer/new" className="btn btn-primary">
                Post your first job
              </Link>
            }
          />
        </div>
      ) : null}

      {data.jobs.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {data.jobs.map((job) => {
            const salary = formatSalaryRange(job.salaryMin, job.salaryMax, job.currency, job.salaryPeriod);
            return (
              <li key={job.id} className="panel p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <ProfessionDot professionId={job.profession} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/employer/jobs/${job.id}/edit`}
                        className="truncate text-base font-semibold hover:text-primary-strong hover:underline"
                      >
                        {job.title}
                      </Link>
                      <span
                        className="chip"
                        data-active={job.status === "published" ? "true" : undefined}
                      >
                        {STATUS_LABELS[job.status]}
                      </span>
                      {job.isSample ? <SampleBadge /> : null}
                    </div>
                    <p className="mt-0.5 truncate text-sm text-ink-soft">
                      {job.companyName} · {job.city}, {job.country}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="chip">{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</span>
                      <span className="chip">{WORK_MODE_LABELS[job.workMode]}</span>
                      {salary ? <span className="chip">{salary}</span> : null}
                      <span className="chip" data-active="true">
                        {pluralize(job.applicants, "applicant")}
                      </span>
                      {job.offers > 0 ? (
                        <span className="chip" data-active="true">
                          {pluralize(job.offers, "offer")}
                        </span>
                      ) : null}
                      {job.interviewEnabled ? (
                        <span className="chip">AI interview on</span>
                      ) : null}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link href={`/employer/applicants?job=${job.id}`} className="btn btn-sm btn-primary">
                        Review {pluralize(job.applicants, "applicant")}
                      </Link>
                      <Link href={`/employer/jobs/${job.id}/edit`} className="btn btn-sm btn-ghost">
                        Edit
                      </Link>
                      {job.status === "published" ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          disabled={busyId === job.id}
                          onClick={() => void setStatus(job, "paused")}
                        >
                          {busyId === job.id ? <Spinner /> : null} Pause
                        </button>
                      ) : job.status !== "closed" ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          disabled={busyId === job.id}
                          onClick={() => void setStatus(job, "published")}
                        >
                          {busyId === job.id ? <Spinner /> : null}{" "}
                          {job.status === "draft" ? "Publish" : "Resume"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          disabled={busyId === job.id}
                          onClick={() => void setStatus(job, "published")}
                        >
                          {busyId === job.id ? <Spinner /> : null} Reopen
                        </button>
                      )}
                      {job.status !== "closed" ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          disabled={busyId === job.id}
                          onClick={() => void setStatus(job, "closed")}
                        >
                          Close
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      <p className="mt-6 text-center text-xs text-ink-faint">
        Vacancies are closed, never deleted — the applicant history stays intact for compliance.
      </p>
    </div>
  );
}
