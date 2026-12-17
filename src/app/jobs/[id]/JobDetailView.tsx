"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useToast } from "@/components/Toaster";
import {
  EmptyState,
  Field,
  LoadingBlock,
  MatchScore,
  Modal,
  SampleBadge,
  Spinner,
  StatusBadge,
} from "@/components/ui";
import {
  CloseIcon,
  DocIcon,
  FlagIcon,
  PinIcon,
  SparklesIcon,
} from "@/components/icons";
import { errorMessage, fetchJson, postJson } from "@/lib/client";
import {
  EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_LABELS,
  WORK_MODE_LABELS,
  formatDate,
  formatSalaryRange,
} from "@/lib/format";
import { getProfession } from "@/lib/professions";
import type { ApplicationStatus, JobWithCompany } from "@/lib/types";
import type { MatchResult } from "@/lib/matching";

/** Response of GET /api/jobs/[id]. */
interface JobDetailResponse {
  found: boolean;
  job: JobWithCompany;
  match: MatchResult | null;
  saved: boolean;
  application: { id: string; status: ApplicationStatus; createdAt: string } | null;
  canApply: boolean;
}

const REPORT_REASONS = [
  { value: "misleading", label: "Misleading description" },
  { value: "scam_or_fraud", label: "Scam or fraud" },
  { value: "discriminatory", label: "Discriminatory requirements" },
  { value: "not_a_real_job", label: "Not a real job" },
  { value: "privacy_concern", label: "Privacy concern" },
  { value: "other", label: "Something else" },
] as const;

type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export default function JobDetailView({ jobId }: { jobId: string }) {
  const toast = useToast();
  const [result, setResult] = useState<{
    data: JobDetailResponse | null;
    error: string | null;
  }>({ data: null, error: null });
  const [aiBusy, setAiBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [coverLetter, setCoverLetter] = useState("");
  const [applyBusy, setApplyBusy] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>("misleading");
  const [reportDetails, setReportDetails] = useState("");
  const [reportBusy, setReportBusy] = useState(false);

  const load = useCallback(
    () =>
      fetchJson<JobDetailResponse>(`/api/jobs/${jobId}`)
        .then((data) => {
          setResult({ data, error: null });
        })
        .catch((err: unknown) => {
          setResult({ data: null, error: errorMessage(err, "Could not load this vacancy.") });
        }),
    [jobId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const data = result.data;
  const job = data?.job;

  const explainWithAi = async () => {
    setAiBusy(true);
    try {
      const outcome = await fetchJson<{ jobId: string; match: MatchResult }>(
        `/api/jobs/${jobId}?explain=ai`,
      );
      setResult((current) =>
        current.data ? { ...current, data: { ...current.data, match: outcome.match } } : current,
      );
    } catch (err) {
      toast.push(errorMessage(err, "Could not generate an AI explanation."), "error");
    } finally {
      setAiBusy(false);
    }
  };

  const toggleSave = async () => {
    if (!data) return;
    const wasSaved = data.saved;
    setResult((current) =>
      current.data ? { ...current, data: { ...current.data, saved: !wasSaved } } : current,
    );
    setSaveBusy(true);
    try {
      const outcome = await postJson<{ saved: boolean }>(`/api/jobs/${jobId}/save`);
      setResult((current) =>
        current.data ? { ...current, data: { ...current.data, saved: outcome.saved } } : current,
      );
      toast.push(
        outcome.saved ? "Saved — find it under Saved." : "Removed from saved vacancies.",
        "success",
      );
    } catch (err) {
      setResult((current) =>
        current.data ? { ...current, data: { ...current.data, saved: wasSaved } } : current,
      );
      toast.push(errorMessage(err, "Could not update saved vacancies."), "error");
    } finally {
      setSaveBusy(false);
    }
  };

  const submitApplication = async () => {
    setApplyBusy(true);
    setApplyError(null);
    try {
      const outcome = await postJson<{
        application: { id: string; status: ApplicationStatus; createdAt: string };
      }>(`/api/jobs/${jobId}/apply`, { coverLetter });
      setResult((current) =>
        current.data
          ? {
              ...current,
              data: {
                ...current.data,
                application: outcome.application,
                canApply: false,
              },
            }
          : current,
      );
      toast.push("Application submitted — track it under Applications.", "success");
    } catch (err) {
      setApplyError(errorMessage(err, "Could not submit the application."));
    } finally {
      setApplyBusy(false);
    }
  };

  const submitReport = async () => {
    setReportBusy(true);
    try {
      await postJson(`/api/jobs/${jobId}/report`, {
        reason: reportReason,
        details: reportDetails,
      });
      setReportOpen(false);
      setReportDetails("");
      toast.push("Report submitted — thank you. Our team will review it.", "success");
    } catch (err) {
      toast.push(errorMessage(err, "Could not submit the report."), "error");
    } finally {
      setReportBusy(false);
    }
  };

  if (result.error) {
    return (
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Vacancy unavailable"
            body={result.error}
            action={
              <Link href="/map" className="btn btn-primary">
                Back to the map
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <LoadingBlock label="Loading vacancy…" />
      </div>
    );
  }

  const profession = getProfession(job.profession);
  const match = data?.match ?? null;
  const salary = formatSalaryRange(job.salaryMin, job.salaryMax, job.currency, job.salaryPeriod);

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
      {/* Header */}
      <div className="panel p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold sm:text-2xl">{job.title}</h1>
              {job.isSample ? <SampleBadge /> : null}
              {job.status !== "published" ? (
                <span className="chip" data-active="true">
                  {job.status === "draft" ? "Draft" : job.status === "paused" ? "Paused" : "Closed"}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              {job.company?.name ?? "Employer"} · {job.city}, {job.region}, {job.country}
            </p>
          </div>
          <MatchScore score={match?.score ?? null} size="lg" />
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {profession ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
              style={{ backgroundColor: profession.color }}
            >
              <span aria-hidden>{profession.icon}</span>
              {profession.code} · {profession.label}
            </span>
          ) : null}
          <span className="chip">{EXPERIENCE_LABELS[job.experienceLevel]}</span>
          <span className="chip">{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</span>
          <span className="chip">{WORK_MODE_LABELS[job.workMode]}</span>
          {salary ? <span className="chip">{salary}</span> : null}
          <span className="chip">{job.openings} opening{job.openings === 1 ? "" : "s"}</span>
          {job.applicationDeadline ? (
            <span className="chip">Apply by {formatDate(job.applicationDeadline)}</span>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {data?.canApply ? (
            <a href="#apply" className="btn btn-primary">
              Apply for this role
            </a>
          ) : data?.application ? (
            <Link href="/applications" className="btn btn-soft">
              View application · <StatusBadge status={data.application.status} />
            </Link>
          ) : null}
          <button
            className="btn btn-ghost"
            onClick={() => void toggleSave()}
            disabled={saveBusy}
            aria-pressed={data?.saved ?? false}
          >
            {saveBusy ? <Spinner /> : null}
            {data?.saved ? "Saved" : "Save for later"}
          </button>
          <button className="btn btn-ghost" onClick={() => setReportOpen(true)}>
            <FlagIcon size={15} /> Report listing
          </button>
        </div>
      </div>

      {/* AI match explanation */}
      <div className="panel mt-4 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <SparklesIcon size={17} className="text-accent" /> Why this matches you
          </h2>
          {match && match.source === "rule-based" ? (
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => void explainWithAi()}
              disabled={aiBusy}
            >
              {aiBusy ? <Spinner /> : null} Explain with AI
            </button>
          ) : null}
        </div>

        {match ? (
          <>
            <p className="mt-2 text-sm text-ink-soft">{match.summary}</p>
            {match.source === "ai" ? (
              <p className="mt-1 text-[11px] text-ink-faint">
                The score is deterministic; only the wording was produced by the configured LLM.
              </p>
            ) : null}

            {match.reasons.length > 0 ? (
              <ul className="mt-3 space-y-1.5">
                {match.reasons.map((reason) => (
                  <li key={reason} className="flex gap-2 text-sm text-ink-soft">
                    <span aria-hidden className="mt-1 text-primary">✓</span>
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {match.components.map((component) => (
                <div key={component.key} className="rounded-xl bg-surface-muted p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{component.label}</span>
                    <span className="text-xs tabular-nums text-ink-soft">
                      {component.score}/{component.max}
                    </span>
                  </div>
                  <div
                    className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#e7dfd1]"
                    role="img"
                    aria-label={`${component.label}: ${component.score} of ${component.max} points`}
                  >
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${(component.score / component.max) * 100}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-ink-soft">{component.detail}</p>
                </div>
              ))}
            </div>

            {match.matchedSkills.length > 0 ? (
              <div className="mt-4">
                <h3 className="text-sm font-semibold">Skills you already list</h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {match.matchedSkills.map((skill) => (
                    <span key={skill} className="chip" data-active="true">
                      ✓ {skill}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {match.missingSkills.length > 0 ? (
              <div className="mt-3">
                <h3 className="text-sm font-semibold">Not yet on your profile</h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {match.missingSkills.map((skill) => (
                    <span key={skill} className="chip">
                      {skill}
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-ink-faint">
                  These are listed by the employer but not on your profile — nothing is assumed on
                  your behalf.
                </p>
              </div>
            ) : null}
          </>
        ) : (
          <p className="mt-2 text-sm text-ink-soft">
            Complete your candidate profile to see why this job matches you.
          </p>
        )}
      </div>

      {/* Description */}
      <div className="panel mt-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">About this role</h2>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
          {job.description}
        </p>

        {job.responsibilities.length > 0 ? (
          <div className="mt-4">
            <h3 className="text-sm font-semibold">What you will do</h3>
            <ul className="mt-1.5 space-y-1.5">
              {job.responsibilities.map((item) => (
                <li key={item} className="flex gap-2 text-sm text-ink-soft">
                  <span aria-hidden className="mt-0.5 text-primary">→</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {job.requirements.length > 0 ? (
          <div className="mt-4">
            <h3 className="text-sm font-semibold">Requirements</h3>
            <ul className="mt-1.5 space-y-1.5">
              {job.requirements.map((item) => (
                <li key={item} className="flex gap-2 text-sm text-ink-soft">
                  <span aria-hidden className="mt-0.5 text-primary">→</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {job.skills.length > 0 ? (
          <div className="mt-4">
            <h3 className="text-sm font-semibold">Skills</h3>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {job.skills.map((skill) => (
                <span key={skill} className="chip">
                  {skill}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-4 flex items-center gap-1.5 border-t border-line pt-3 text-xs text-ink-faint">
          <PinIcon size={14} />
          {job.city}, {job.country} · Requires {job.minExperienceYears} yr minimum ·
          Published {job.publishedAt ? formatDate(job.publishedAt) : "—"}
        </div>
      </div>

      {/* Apply panel (#apply anchor) */}
      <div id="apply" className="panel mt-4 scroll-mt-20 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <DocIcon size={17} className="text-primary" /> Apply
        </h2>

        {data?.application ? (
          <div className="mt-3 rounded-xl bg-surface-muted p-4">
            <p className="text-sm font-semibold">
              You applied on {formatDate(data.application.createdAt)}.
            </p>
            <div className="mt-2">
              <StatusBadge status={data.application.status} />
            </div>
            <p className="mt-2 text-xs text-ink-soft">
              Your cover letter and match summary are stored securely with the application. The
              employer can move this forward; you will be notified of any change.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/applications" className="btn btn-sm btn-primary">
                View in Applications
              </Link>
              <Link href="/messages" className="btn btn-sm btn-ghost">
                Messages
              </Link>
            </div>
          </div>
        ) : data?.canApply ? (
          <>
            <p className="mt-1.5 text-sm text-ink-soft">
              Your match summary is stored with the application so the employer sees the same
              transparent explanation you do.
            </p>
            <div className="mt-3">
              <Field
                label="Cover letter (optional)"
                htmlFor="cover-letter"
                hint="Briefly: why this role, and one concrete example of relevant work."
              >
                <textarea
                  id="cover-letter"
                  className="input min-h-28 resize-y"
                  maxLength={2000}
                  placeholder="I am applying because…"
                  value={coverLetter}
                  onChange={(event) => setCoverLetter(event.target.value)}
                />
              </Field>
            </div>
            {applyError ? (
              <p role="alert" className="mt-2 rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
                {applyError}
              </p>
            ) : null}
            <button
              className="btn btn-primary mt-3"
              onClick={() => void submitApplication()}
              disabled={applyBusy}
            >
              {applyBusy ? (
                <>
                  <Spinner /> Submitting…
                </>
              ) : (
                "Submit application"
              )}
            </button>
          </>
        ) : (
          <p className="mt-2 text-sm text-ink-soft">
            This vacancy is no longer accepting applications — {job.status === "closed"
              ? "it has been closed"
              : "it is currently paused"}.
          </p>
        )}
      </div>

      {/* Report modal */}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report this listing"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setReportOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={() => void submitReport()}
              disabled={reportBusy}
            >
              {reportBusy ? <Spinner /> : null} Submit report
            </button>
          </>
        }
      >
        <p className="text-sm text-ink-soft">
          Reports are private and reviewed by the WorkHop team. Real vacancies only — if something
          looks wrong, tell us.
        </p>
        <div className="mt-3 grid gap-1.5">
          {REPORT_REASONS.map((reason) => (
            <label key={reason.value} className="flex cursor-pointer items-center gap-2.5">
              <input
                type="radio"
                name="report-reason"
                className="accent-[#596747]"
                checked={reportReason === reason.value}
                onChange={() => setReportReason(reason.value)}
              />
              <span className="text-sm">{reason.label}</span>
            </label>
          ))}
        </div>
        <div className="mt-3">
          <Field label="Details (optional)" htmlFor="report-details">
            <textarea
              id="report-details"
              className="input min-h-20 resize-y"
              maxLength={1500}
              value={reportDetails}
              onChange={(event) => setReportDetails(event.target.value)}
              placeholder="Anything that helps us review it…"
            />
          </Field>
        </div>
        <button
          className="mt-3 flex items-center gap-1 text-xs font-semibold text-ink-soft hover:text-ink"
          onClick={() => setReportOpen(false)}
        >
          <CloseIcon size={13} /> Cancel
        </button>
      </Modal>
    </div>
  );
}
