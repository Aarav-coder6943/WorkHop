"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useToast } from "@/components/Toaster";
import {
  EmptyState,
  LoadingBlock,
  MatchScore,
  ProfessionDot,
  SampleBadge,
  Spinner,
} from "@/components/ui";
import { errorMessage, fetchJson, postJson } from "@/lib/client";
import {
  EMPLOYMENT_TYPE_LABELS,
  WORK_MODE_LABELS,
  formatSalaryRange,
  timeAgo,
} from "@/lib/format";
import type { Job } from "@/lib/types";

type SavedJob = Job & {
  companyName: string;
  companySample: boolean;
  matchScore: number | null;
  savedAt: string | null;
};

interface SavedResponse {
  jobs: SavedJob[];
  profileComplete: boolean;
}

export default function SavedView() {
  const toast = useToast();
  const [jobs, setJobs] = useState<SavedJob[] | null>(null);
  const [profileComplete, setProfileComplete] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const load = useCallback(() => {
    return fetchJson<SavedResponse>("/api/saved")
      .then((data) => {
        setJobs(data.jobs);
        setProfileComplete(data.profileComplete);
        setError(null);
      })
      .catch((err: unknown) => {
        setError(errorMessage(err, "Could not load saved vacancies."));
      });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (job: SavedJob) => {
    setRemovingId(job.id);
    setJobs((current) => current?.filter((j) => j.id !== job.id) ?? null);
    try {
      await postJson<{ saved: boolean }>(`/api/jobs/${job.id}/save`, { saved: false });
      toast.push("Removed from saved", "success");
    } catch (err) {
      setJobs((current) => (current ? [job, ...current] : current));
      toast.push(errorMessage(err, "Could not update saved vacancies."), "error");
    } finally {
      setRemovingId(null);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Saved vacancies unavailable"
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

  if (!jobs) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <LoadingBlock label="Loading saved vacancies…" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
      <header>
        <h1 className="text-xl font-semibold sm:text-2xl">Saved vacancies</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Shortlist roles to compare later — nothing is applied for automatically.
        </p>
      </header>

      {!profileComplete ? (
        <div className="panel mt-4 flex flex-wrap items-center justify-between gap-3 bg-accent-soft/60 p-4">
          <p className="text-sm text-ink-soft">
            Complete your profile to see match scores on saved roles.
          </p>
          <Link href="/profile" className="btn btn-sm btn-primary">
            Complete profile
          </Link>
        </div>
      ) : null}

      {jobs.length === 0 ? (
        <div className="panel mt-4">
          <EmptyState
            title="Nothing saved yet"
            body="Tap “Save for later” on any vacancy — from the map preview or the job page — and it will show up here."
            icon={<span aria-hidden className="text-2xl">🔖</span>}
            action={
              <Link href="/map" className="btn btn-primary">
                Browse the map
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {jobs.map((job) => {
            const salary = formatSalaryRange(job.salaryMin, job.salaryMax, job.currency, job.salaryPeriod);
            return (
              <li key={job.id} className="panel p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <ProfessionDot professionId={job.profession} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/jobs/${job.id}`}
                        className="truncate text-base font-semibold hover:text-primary-strong hover:underline"
                      >
                        {job.title}
                      </Link>
                      {job.isSample || job.companySample ? <SampleBadge /> : null}
                    </div>
                    <p className="mt-0.5 truncate text-sm text-ink-soft">
                      {job.companyName} · {job.city}, {job.country}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {salary ? <span className="chip">{salary}</span> : null}
                      <span className="chip">{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</span>
                      <span className="chip">{WORK_MODE_LABELS[job.workMode]}</span>
                      {job.status !== "published" ? (
                        <span className="chip" data-active="true">
                          {job.status === "paused" ? "Paused" : "Closed"}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link href={`/jobs/${job.id}`} className="btn btn-sm btn-primary">
                        View details
                      </Link>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => void remove(job)}
                        disabled={removingId === job.id}
                      >
                        {removingId === job.id ? <Spinner /> : null} Remove
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <MatchScore score={job.matchScore} />
                    <span className="text-[11px] text-ink-faint">match</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {jobs.length > 0 ? (
        <p className="mt-5 text-center text-xs text-ink-faint">
          {jobs.length} saved · last activity {timeAgo(jobs[0]!.updatedAt)}
        </p>
      ) : null}
    </div>
  );
}
