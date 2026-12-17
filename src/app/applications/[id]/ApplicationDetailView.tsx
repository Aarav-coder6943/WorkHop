"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { useToast } from "@/components/Toaster";
import {
  EmptyState,
  Field,
  LoadingBlock,
  MatchScore,
  Modal,
  ProfessionDot,
  Spinner,
  StatusBadge,
} from "@/components/ui";
import { errorMessage, fetchJson, patchJson, postJson } from "@/lib/client";
import {
  APPLICATION_STATUS_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_LABELS,
  WORK_MODE_LABELS,
  WITHDRAWABLE_STATUSES,
  formatDate,
  formatSalaryRange,
  timeAgo,
} from "@/lib/format";
import { getProfession } from "@/lib/professions";
import type {
  Application,
  ApplicationEvent,
  ApplicationStatus,
  InterviewReport,
  InterviewSession,
  JobWithCompany,
  Role,
} from "@/lib/types";

interface CandidateSnapshot {
  fullName: string;
  profession: string;
  experienceLevel: keyof typeof EXPERIENCE_LABELS;
  yearsExperience: number;
  skills: string[];
  qualifications: Array<{ title: string; institution: string; year: string }>;
  headline: string;
  city: string;
  visibility: string;
}

interface ApplicationDetailResponse {
  application: Application;
  job: JobWithCompany | null;
  events: ApplicationEvent[];
  candidate: CandidateSnapshot | null;
  interview: InterviewSession | null;
  report: InterviewReport | null;
}

/** Statuses an employer may move an application to. */
const EMPLOYER_ALLOWED: ApplicationStatus[] = [
  "under_review",
  "interview_invited",
  "interview_completed",
  "shortlisted",
  "offer_made",
  "rejected",
];

const RECOMMENDATION_LABELS: Record<InterviewReport["recommendation"], string> = {
  proceed: "Evidence supports progressing this candidate",
  review: "Worth a closer look — mixed evidence",
  not_enough_evidence: "Not enough evidence to judge",
};

export default function ApplicationDetailView({
  applicationId,
  role,
}: {
  applicationId: string;
  role: Role;
}) {
  const router = useRouter();
  const toast = useToast();
  const [result, setResult] = useState<{
    data: ApplicationDetailResponse | null;
    error: string | null;
  }>({ data: null, error: null });
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nextStatus, setNextStatus] = useState<ApplicationStatus | "">("");
  const [note, setNote] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);

  const load = useCallback(
    () =>
      fetchJson<ApplicationDetailResponse>(`/api/applications/${applicationId}`)
        .then((data) => {
          setResult({ data, error: null });
        })
        .catch((err: unknown) => {
          setResult({ data: null, error: errorMessage(err, "Could not load this application.") });
        }),
    [applicationId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const data = result.data;
  const application = data?.application;
  const job = data?.job ?? null;

  const withdraw = async () => {
    setBusy(true);
    try {
      await patchJson(`/api/applications/${applicationId}`, {
        status: "withdrawn",
        note: "Withdrawn by the candidate",
      });
      setWithdrawOpen(false);
      toast.push("Application withdrawn", "success");
      await load();
    } catch (err) {
      toast.push(errorMessage(err, "Could not withdraw this application."), "error");
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async () => {
    if (!nextStatus) return;
    setBusy(true);
    try {
      await patchJson(`/api/applications/${applicationId}`, { status: nextStatus, note });
      toast.push(`Moved to “${APPLICATION_STATUS_LABELS[nextStatus]}”`, "success");
      setNextStatus("");
      setNote("");
      await load();
    } catch (err) {
      toast.push(errorMessage(err, "Could not update the status."), "error");
    } finally {
      setBusy(false);
    }
  };

  const openConversation = async () => {
    setBusy(true);
    try {
      const outcome = await postJson<{ conversation: { id: string } }>("/api/conversations", {
        applicationId,
      });
      setConversationId(outcome.conversation.id);
      router.push(`/messages/${outcome.conversation.id}`);
    } catch (err) {
      toast.push(errorMessage(err, "Could not open the conversation."), "error");
    } finally {
      setBusy(false);
    }
  };

  if (result.error) {
    return (
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Application unavailable"
            body={result.error}
            action={
              <Link href={role === "employer" ? "/employer" : "/applications"} className="btn btn-primary">
                Go back
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (!application || !data) {
    return (
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <LoadingBlock label="Loading application…" />
      </div>
    );
  }

  const profession = job ? getProfession(job.profession) : null;
  const salary = job
    ? formatSalaryRange(job.salaryMin, job.salaryMax, job.currency, job.salaryPeriod)
    : null;
  const canWithdraw =
    role === "candidate" &&
    WITHDRAWABLE_STATUSES.includes(application.status) &&
    application.status !== "withdrawn";
  const interviewHref = data.interview
    ? `/interview/${data.interview.id}`
    : `/interview/${application.id}`;
  const canStartInterview =
    role === "candidate" &&
    job?.interviewEnabled &&
    !["rejected", "withdrawn", "offer_made"].includes(application.status);

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
      {/* Header */}
      <div className="panel p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold sm:text-2xl">
                {job ? job.title : "Vacancy no longer listed"}
              </h1>
              <StatusBadge status={application.status} />
            </div>
            <p className="mt-1 flex items-center gap-2 text-sm text-ink-soft">
              {profession ? <ProfessionDot professionId={job!.profession} /> : null}
              <span className="min-w-0 truncate">
                {job ? `${job.company?.name ?? "Employer"} · ${job.city}, ${job.country}` : "—"}
              </span>
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {job ? (
                <>
                  <span className="chip">{EXPERIENCE_LABELS[job.experienceLevel]}</span>
                  <span className="chip">{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</span>
                  <span className="chip">{WORK_MODE_LABELS[job.workMode]}</span>
                  {salary ? <span className="chip">{salary}</span> : null}
                </>
              ) : null}
              <span className="chip">Applied {formatDate(application.createdAt)}</span>
            </div>
          </div>
          <div className="flex flex-col items-center gap-1">
            <MatchScore score={application.matchScore} size="lg" />
            <span className="text-[11px] text-ink-faint">match at apply</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {job ? (
            <Link href={`/jobs/${job.id}`} className="btn btn-sm btn-ghost">
              View vacancy
            </Link>
          ) : null}
          {role === "candidate" ? (
            <>
              <button className="btn btn-sm btn-soft" onClick={() => void openConversation()} disabled={busy}>
                {busy && !withdrawOpen ? <Spinner /> : null} Message employer
              </button>
              {canStartInterview ? (
                <Link href={interviewHref} className="btn btn-sm btn-ghost">
                  {data.interview
                    ? data.interview.status === "completed"
                      ? "View AI interview report"
                      : "Resume AI interview"
                    : "Start AI preliminary interview"}
                </Link>
              ) : null}
              {canWithdraw ? (
                <button className="btn btn-sm btn-danger" onClick={() => setWithdrawOpen(true)}>
                  Withdraw
                </button>
              ) : null}
            </>
          ) : (
            <button className="btn btn-sm btn-soft" onClick={() => void openConversation()} disabled={busy}>
              {busy ? <Spinner /> : null} Message candidate
            </button>
          )}
        </div>
      </div>

      {/* Employer: candidate profile + status controls */}
      {role === "employer" ? (
        <>
          <div className="panel mt-4 p-5 sm:p-6">
            <h2 className="text-base font-semibold">Candidate</h2>
            {data.candidate ? (
              <>
                <p className="mt-2 text-sm font-semibold">{data.candidate.fullName}</p>
                <p className="text-sm text-ink-soft">
                  {data.candidate.headline || getProfession(data.candidate.profession)?.label}
                  {data.candidate.headline ? ` · ${getProfession(data.candidate.profession)?.label ?? ""}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="chip">
                    {EXPERIENCE_LABELS[data.candidate.experienceLevel]} ·{" "}
                    {data.candidate.yearsExperience} yr
                  </span>
                  <span className="chip">{data.candidate.city}</span>
                  {data.candidate.skills.map((skill) => (
                    <span key={skill} className="chip">
                      {skill}
                    </span>
                  ))}
                </div>
                {data.candidate.qualifications.length > 0 ? (
                  <ul className="mt-3 space-y-1 text-sm text-ink-soft">
                    {data.candidate.qualifications.map((qualification, index) => (
                      <li key={`${qualification.title}-${index}`}>
                        <span className="font-medium text-ink">{qualification.title}</span>
                        {qualification.institution ? ` · ${qualification.institution}` : ""}
                        {qualification.year ? ` · ${qualification.year}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="mt-3 text-xs text-ink-faint">
                  Visibility: {data.candidate.visibility === "all" ? "searchable by everyone" : data.candidate.visibility === "employers" ? "visible to employers" : "hidden — only you see this profile"}. City-level location only; exact addresses are never shared.
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">
                This candidate's profile is hidden, so only their cover letter and match score are
                shown. You can still message them.
              </p>
            )}
          </div>

          <div className="panel mt-4 p-5 sm:p-6">
            <h2 className="text-base font-semibold">Move this application forward</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Current status: <StatusBadge status={application.status} /> — every change is logged
              with a timestamp below.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <Field label="New status" htmlFor="status-select">
                <select
                  id="status-select"
                  className="input"
                  value={nextStatus}
                  onChange={(event) => setNextStatus(event.target.value as ApplicationStatus | "")}
                >
                  <option value="">Choose a status…</option>
                  {EMPLOYER_ALLOWED.filter((status) => status !== application.status).map((status) => (
                    <option key={status} value={status}>
                      {APPLICATION_STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </Field>
              <button
                className="btn btn-primary"
                onClick={() => void updateStatus()}
                disabled={!nextStatus || busy}
              >
                {busy ? <Spinner /> : null} Update status
              </button>
            </div>
            <div className="mt-3">
              <Field
                label="Note to the candidate (optional)"
                htmlFor="status-note"
                hint="Plain text, visible in the candidate's timeline."
              >
                <input
                  id="status-note"
                  className="input"
                  maxLength={600}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="e.g. Interview slots sent by email"
                />
              </Field>
            </div>
          </div>
        </>
      ) : null}

      {/* Interview report (advisory) */}
      {data.report ? (
        <div className="panel mt-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">AI preliminary interview report</h2>
            <span className="chip" data-active="true">
              {RECOMMENDATION_LABELS[data.report.recommendation]}
            </span>
          </div>
          <p className="mt-2 text-sm text-ink-soft">{data.report.summary}</p>

          {data.report.strengths.length > 0 ? (
            <div className="mt-3">
              <h3 className="text-sm font-semibold">Evidence of strengths</h3>
              <ul className="mt-1.5 space-y-2">
                {data.report.strengths.map((finding, index) => (
                  <li key={`s-${index}`} className="rounded-xl bg-surface-muted p-3">
                    <p className="text-sm font-semibold">{finding.title}</p>
                    <p className="mt-0.5 text-sm italic text-ink-soft">“{finding.evidence}”</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {data.report.gaps.length > 0 ? (
            <div className="mt-3">
              <h3 className="text-sm font-semibold">Areas needing clarification</h3>
              <ul className="mt-1.5 space-y-2">
                {data.report.gaps.map((finding, index) => (
                  <li key={`g-${index}`} className="rounded-xl bg-surface-muted p-3">
                    <p className="text-sm font-semibold">{finding.title}</p>
                    <p className="mt-0.5 text-sm italic text-ink-soft">“{finding.evidence}”</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-faint">
            <span>Evidence coverage: {Math.round(data.report.evidenceCoverage * 100)}%</span>
            <span aria-hidden>·</span>
            <span>
              {data.report.generatedBy === "ai" ? "Written by the configured LLM" : "Rule-based"}
            </span>
            <span aria-hidden>·</span>
            <span>Generated {formatDate(data.report.createdAt)}</span>
          </div>
          <p className="mt-2 rounded-xl bg-accent-soft px-3 py-2 text-xs text-ink-soft">
            Advisory only. The report quotes the candidate's own answers and never assesses
            appearance, accent, personality or any protected characteristic.{" "}
            {role === "employer" ? "Review the evidence before deciding." : "Your answers are the evidence."}
          </p>
        </div>
      ) : null}

      {/* Cover letter + match summary */}
      <div className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Your application</h2>
        {application.matchSummary ? (
          <div className="mt-3 rounded-xl bg-surface-muted p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Match summary shared with the employer
            </p>
            <p className="mt-1 text-sm text-ink-soft">{application.matchSummary}</p>
          </div>
        ) : null}
        <div className="mt-3">
          <h3 className="text-sm font-semibold">Cover letter</h3>
          {application.coverLetter ? (
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
              {application.coverLetter}
            </p>
          ) : (
            <p className="mt-1.5 text-sm text-ink-faint">No cover letter was included.</p>
          )}
        </div>
      </div>

      {/* Timeline */}
      <div className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Activity</h2>
        <ol className="mt-3 space-y-3">
          {data.events.map((event) => (
            <li key={event.id} className="flex gap-3">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
              <div className="min-w-0">
                <p className="text-sm">
                  <span className="font-semibold">
                    {event.fromStatus
                      ? `${APPLICATION_STATUS_LABELS[event.fromStatus]} → ${APPLICATION_STATUS_LABELS[event.toStatus]}`
                      : `Application ${APPLICATION_STATUS_LABELS[event.toStatus].toLowerCase()}`}
                  </span>
                </p>
                {event.note ? <p className="text-sm text-ink-soft">{event.note}</p> : null}
                <p className="mt-0.5 text-xs text-ink-faint">{timeAgo(event.createdAt)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <Modal
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        title="Withdraw this application?"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setWithdrawOpen(false)}>
              Keep it
            </button>
            <button className="btn btn-danger" onClick={() => void withdraw()} disabled={busy}>
              {busy ? <Spinner /> : null} Withdraw
            </button>
          </>
        }
      >
        <p className="text-sm text-ink-soft">
          The employer keeps the record and the audit trail. You will not be able to re-apply to
          this vacancy.
        </p>
      </Modal>

      {conversationId ? (
        <p className="mt-4 text-center text-sm text-ink-soft">Opening conversation…</p>
      ) : null}
    </div>
  );
}
