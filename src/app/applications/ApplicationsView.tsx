"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { useToast } from "@/components/Toaster";
import {
  EmptyState,
  LoadingBlock,
  MatchScore,
  Modal,
  ProfessionDot,
  Spinner,
  StatusBadge,
} from "@/components/ui";
import { errorMessage, fetchJson, patchJson } from "@/lib/client";
import {
  APPLICATION_STATUS_LABELS,
  WITHDRAWABLE_STATUSES,
  formatSalaryRange,
  timeAgo,
} from "@/lib/format";
import type { ApplicationStatus, ApplicationWithJob } from "@/lib/types";

interface ApplicationsResponse {
  applications: ApplicationWithJob[];
  role: "candidate";
}

type StatusFilter = "all" | ApplicationStatus;

export default function ApplicationsView({
  highlight,
  name,
}: {
  highlight: string | null;
  name: string;
}) {
  const toast = useToast();
  const [applications, setApplications] = useState<ApplicationWithJob[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [withdrawTarget, setWithdrawTarget] = useState<ApplicationWithJob | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const highlightRef = useRef<string | null>(highlight);

  const load = useCallback(
    () =>
      fetchJson<ApplicationsResponse>("/api/applications")
        .then((data) => {
          setApplications(data.applications);
          setError(null);
        })
        .catch((err: unknown) => {
          setError(errorMessage(err, "Could not load your applications."));
        }),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Scroll the application a notification points at into view, once it lands.
  useEffect(() => {
    if (!applications || !highlightRef.current) return;
    const target = document.getElementById(`application-${highlightRef.current}`);
    highlightRef.current = null;
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [applications]);

  const confirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    try {
      await patchJson(`/api/applications/${withdrawTarget.id}`, {
        status: "withdrawn",
        note: "Withdrawn by the candidate",
      });
      toast.push("Application withdrawn", "success");
      setWithdrawTarget(null);
      await load();
    } catch (err) {
      toast.push(errorMessage(err, "Could not withdraw this application."), "error");
    } finally {
      setWithdrawing(false);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Applications unavailable"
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

  if (!applications) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <LoadingBlock label="Loading your applications…" />
      </div>
    );
  }

  const statuses = Array.from(new Set(applications.map((a) => a.status)));
  const visible =
    filter === "all" ? applications : applications.filter((a) => a.status === filter);

  return (
    <div className="mx-auto max-w-3xl p-4 pb-12 sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">Your applications</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {applications.length === 0
              ? `Welcome, ${name}. Applications you submit appear here with live status.`
              : `${applications.length} application${applications.length === 1 ? "" : "s"} · employers update the status, and every change is logged below the application.`}
          </p>
        </div>
        <Link href="/map" className="btn btn-ghost btn-sm">
          Find more roles
        </Link>
      </header>

      {applications.length === 0 ? (
        <div className="panel mt-4">
          <EmptyState
            title="No applications yet"
            body="Open the map, filter to your profession, and apply to a role you like. You can track every status change here."
            icon={<span aria-hidden className="text-2xl">🧭</span>}
            action={
              <Link href="/map" className="btn btn-primary">
                Explore the map
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {statuses.length > 1 ? (
            <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by status">
              <button
                type="button"
                role="tab"
                aria-selected={filter === "all"}
                className="chip"
                data-active={filter === "all" ? "true" : undefined}
                onClick={() => setFilter("all")}
              >
                All ({applications.length})
              </button>
              {statuses.map((status) => {
                const count = applications.filter((a) => a.status === status).length;
                return (
                  <button
                    key={status}
                    type="button"
                    role="tab"
                    aria-selected={filter === status}
                    className="chip"
                    data-active={filter === status ? "true" : undefined}
                    onClick={() => setFilter(status)}
                  >
                    {APPLICATION_STATUS_LABELS[status]} ({count})
                  </button>
                );
              })}
            </div>
          ) : null}

          <ul className="mt-4 space-y-3">
            {visible.map((application) => {
              const job = application.job;
              const withdrawable =
                WITHDRAWABLE_STATUSES.includes(application.status);
              const highlighted = highlight === application.id;
              return (
                <li
                  key={application.id}
                  id={`application-${application.id}`}
                  className={`panel scroll-mt-24 p-4 sm:p-5 ${
                    highlighted ? "ring-2 ring-primary" : ""
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <ProfessionDot professionId={job?.profession ?? ""} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/applications/${application.id}`}
                          className="truncate text-base font-semibold hover:text-primary-strong hover:underline"
                        >
                          {job?.title ?? "Vacancy no longer listed"}
                        </Link>
                        <StatusBadge status={application.status} />
                      </div>
                      <p className="mt-0.5 truncate text-sm text-ink-soft">
                        {job ? `${job.company?.name ?? "Employer"} · ${job.city}, ${job.country}` : ""}
                      </p>

                      {job ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(() => {
                            const salary = formatSalaryRange(
                              job.salaryMin,
                              job.salaryMax,
                              job.currency,
                              job.salaryPeriod,
                            );
                            return salary ? <span className="chip">{salary}</span> : null;
                          })()}
                          <span className="chip">Applied {timeAgo(application.createdAt)}</span>
                          {application.matchScore != null ? (
                            <span className="chip" data-active="true">
                              {application.matchScore}% match
                            </span>
                          ) : null}
                        </div>
                      ) : null}

                      {application.matchSummary ? (
                        <p className="mt-2 text-sm text-ink-soft">{application.matchSummary}</p>
                      ) : null}

                      <div className="mt-3 flex flex-wrap gap-2">
                        <Link href={`/applications/${application.id}`} className="btn btn-sm btn-primary">
                          Open application
                        </Link>
                        {job ? (
                          <Link href={`/jobs/${job.id}`} className="btn btn-sm btn-ghost">
                            View vacancy
                          </Link>
                        ) : null}
                        {application.status === "interview_invited" ? (
                          <Link href="/messages" className="btn btn-sm btn-soft">
                            Reply to employer
                          </Link>
                        ) : null}
                        {withdrawable ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => setWithdrawTarget(application)}
                          >
                            Withdraw
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <MatchScore score={application.matchScore} />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <Modal
        open={withdrawTarget !== null}
        onClose={() => setWithdrawTarget(null)}
        title="Withdraw this application?"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setWithdrawTarget(null)}>
              Keep it
            </button>
            <button
              className="btn btn-danger"
              onClick={() => void confirmWithdraw()}
              disabled={withdrawing}
            >
              {withdrawing ? <Spinner /> : null} Withdraw application
            </button>
          </>
        }
      >
        <p className="text-sm text-ink-soft">
          {withdrawTarget?.job
            ? `Your application for ${withdrawTarget.job.title} will be marked as withdrawn. The employer keeps the record and the audit trail — nothing is deleted, and you cannot re-apply to the same vacancy.`
            : "This application will be marked as withdrawn."}
        </p>
      </Modal>

      <p className="mt-6 text-center text-xs text-ink-faint">
        Status changes are recorded with a timestamp so both sides can see what happened.
      </p>
    </div>
  );
}
