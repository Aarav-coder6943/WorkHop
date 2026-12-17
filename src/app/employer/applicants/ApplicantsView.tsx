"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  EmptyState,
  LoadingBlock,
  MatchScore,
  ProfessionDot,
  StatusBadge,
} from "@/components/ui";
import { errorMessage, fetchJson } from "@/lib/client";
import {
  APPLICATION_STATUS_LABELS,
  EXPERIENCE_LABELS,
  formatDate,
} from "@/lib/format";
import { getProfession } from "@/lib/professions";
import type {
  ApplicationStatus,
  ApplicationWithCandidate,
  InterviewReport,
  Job,
} from "@/lib/types";

interface ApplicantRow extends ApplicationWithCandidate {
  interview: {
    sessionId: string;
    status: string;
    hasReport: boolean;
    reportSummary: string | null;
    recommendation: InterviewReport["recommendation"] | null;
    evidenceCoverage: number | null;
    generatedBy: "ai" | "rule-based" | null;
  } | null;
}

interface ApplicantsResponse {
  job: Job;
  applications: ApplicantRow[];
}

interface VacancyOption {
  id: string;
  title: string;
  companyName: string;
  status: string;
  applicants: number;
}

interface VacanciesResponse {
  jobs: VacancyOption[];
}

const RECOMMENDATION_LABELS: Partial<Record<InterviewReport["recommendation"], string>> = {
  proceed: "Recommend progressing",
  review: "Review the evidence",
  not_enough_evidence: "Needs clarification",
};

export default function ApplicantsView({ jobId }: { jobId: string | null }) {
  const [result, setResult] = useState<{
    data: ApplicantsResponse | null;
    error: string | null;
  }>({ data: null, error: null });
  const [vacancies, setVacancies] = useState<VacancyOption[] | null>(null);
  const [filter, setFilter] = useState<ApplicationStatus | "all">("all");

  const load = useCallback(() => {
    if (!jobId) {
      return fetchJson<VacanciesResponse>("/api/employer/jobs")
        .then((data) => {
          setVacancies(data.jobs);
          setResult({ data: null, error: null });
        })
        .catch((err: unknown) => {
          setVacancies([]);
          setResult({ data: null, error: errorMessage(err, "Could not load your vacancies.") });
        });
    }
    return fetchJson<ApplicantsResponse>(`/api/jobs/${jobId}/applicants`)
      .then((data) => {
        setResult({ data, error: null });
      })
      .catch((err: unknown) => {
        setResult({ data: null, error: errorMessage(err, "Could not load applicants.") });
      });
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  // ---- Vacancy picker (no ?job= supplied) ----------------------------------
  if (!jobId) {
    return (
      <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
        <header>
          <h1 className="text-xl font-semibold sm:text-2xl">Applicants</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Choose a vacancy to review its applicants.
          </p>
        </header>

        {result.error ? (
          <div className="panel mt-4">
            <EmptyState
              title="Could not load vacancies"
              body={result.error}
              action={
                <button className="btn btn-primary" onClick={() => void load()}>
                  Try again
                </button>
              }
            />
          </div>
        ) : !vacancies ? (
          <div className="panel mt-4">
            <LoadingBlock label="Loading vacancies…" />
          </div>
        ) : vacancies.length === 0 ? (
          <div className="panel mt-4">
            <EmptyState
              title="No vacancies yet"
              body="Post a vacancy first — applicants appear here once candidates apply."
              action={
                <Link href="/employer/new" className="btn btn-primary">
                  Post a job
                </Link>
              }
            />
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {vacancies.map((vacancy) => (
              <li key={vacancy.id}>
                <Link
                  href={`/employer/applicants?job=${vacancy.id}`}
                  className="panel flex items-center justify-between gap-3 p-4 transition hover:border-line-strong"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{vacancy.title}</span>
                    <span className="block text-xs text-ink-soft">
                      {vacancy.companyName} · {vacancy.status === "published" ? "Live" : vacancy.status} ·{" "}
                      {vacancy.applicants} applicant{vacancy.applicants === 1 ? "" : "s"}
                    </span>
                  </span>
                  <span className="btn btn-sm btn-ghost">Review</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  // ---- Applicant list -------------------------------------------------------
  if (result.error) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Applicants unavailable"
            body={result.error}
            action={
              <Link href="/employer" className="btn btn-primary">
                Back to vacancies
              </Link>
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
        <LoadingBlock label="Loading applicants…" />
      </div>
    );
  }

  const statuses = Array.from(new Set(data.applications.map((row) => row.status)));
  const visible =
    filter === "all" ? data.applications : data.applications.filter((row) => row.status === filter);

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ProfessionDot professionId={data.job.profession} />
            <h1 className="text-xl font-semibold sm:text-2xl">{data.job.title}</h1>
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            {data.job.city}, {data.job.country} · {data.applications.length} applicant
            {data.applications.length === 1 ? "" : "s"} ·{" "}
            {getProfession(data.job.profession)?.label}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/employer" className="btn btn-sm btn-ghost">
            All vacancies
          </Link>
          <Link href={`/employer/jobs/${data.job.id}/edit`} className="btn btn-sm btn-ghost">
            Edit vacancy
          </Link>
        </div>
      </header>

      {statuses.length > 1 ? (
        <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter applicants">
          <button
            type="button"
            role="tab"
            aria-selected={filter === "all"}
            className="chip"
            data-active={filter === "all" ? "true" : undefined}
            onClick={() => setFilter("all")}
          >
            All ({data.applications.length})
          </button>
          {statuses.map((status) => (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={filter === status}
              className="chip"
              data-active={filter === status ? "true" : undefined}
              onClick={() => setFilter(status)}
            >
              {APPLICATION_STATUS_LABELS[status]} (
              {data.applications.filter((row) => row.status === status).length})
            </button>
          ))}
        </div>
      ) : null}

      {data.applications.length === 0 ? (
        <div className="panel mt-4">
          <EmptyState
            title="No applicants yet"
            body="When candidates apply you can review them here — move them through the pipeline, invite them to the AI preliminary interview, and message them."
            icon={<span aria-hidden className="text-2xl">🧑‍💼</span>}
            action={
              <Link href="/map" className="btn btn-primary">
                See how your vacancy looks
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {visible.map((row) => (
            <li key={row.id} className="panel p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/applications/${row.id}`}
                      className="text-base font-semibold hover:text-primary-strong hover:underline"
                    >
                      {row.candidate?.fullName ?? "Candidate with hidden profile"}
                    </Link>
                    <StatusBadge status={row.status} />
                    {row.interview ? (
                      <span className="chip" data-active="true">
                        AI interview {row.interview.status === "completed" ? "done" : "in progress"}
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-0.5 text-sm text-ink-soft">
                    {row.candidate?.headline ||
                      (row.candidate
                        ? getProfession(row.candidate.profession)?.label
                        : "Profile hidden — cover letter and match only")}
                    {row.candidate ? ` · ${row.candidate.city}` : ""}
                  </p>

                  {row.candidate ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="chip">
                        {EXPERIENCE_LABELS[row.candidate.experienceLevel]} ·{" "}
                        {row.candidate.yearsExperience} yr
                      </span>
                      {row.candidate.skills.slice(0, 6).map((skill) => (
                        <span key={skill} className="chip">
                          {skill}
                        </span>
                      ))}
                      {row.candidate.skills.length > 6 ? (
                        <span className="chip">+{row.candidate.skills.length - 6} more</span>
                      ) : null}
                    </div>
                  ) : null}

                  {row.coverLetter ? (
                    <p className="mt-2 line-clamp-2 text-sm text-ink-soft">{row.coverLetter}</p>
                  ) : null}

                  {row.interview?.hasReport ? (
                    <div className="mt-2 rounded-xl bg-surface-muted p-3">
                      <p className="text-sm">
                        <span className="font-semibold">
                          {row.interview.recommendation
                            ? RECOMMENDATION_LABELS[row.interview.recommendation] ?? "Report ready"
                            : "Report ready"}
                        </span>
                        {row.interview.evidenceCoverage != null
                          ? ` · ${Math.round(row.interview.evidenceCoverage * 100)}% evidence coverage`
                          : ""}
                        {row.interview.generatedBy
                          ? ` · ${row.interview.generatedBy === "ai" ? "AI-written" : "rule-based"}`
                          : ""}
                      </p>
                      {row.interview.reportSummary ? (
                        <p className="mt-1 line-clamp-2 text-sm text-ink-soft">
                          {row.interview.reportSummary}
                        </p>
                      ) : null}
                      <p className="mt-1 text-[11px] text-ink-faint">
                        Advisory — open the application to read the quoted evidence.
                      </p>
                    </div>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Link href={`/applications/${row.id}`} className="btn btn-sm btn-primary">
                      Review & update status
                    </Link>
                    <span className="text-xs text-ink-faint">
                      Applied {formatDate(row.createdAt)}
                    </span>
                  </div>
                </div>
                <MatchScore score={row.matchScore} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
