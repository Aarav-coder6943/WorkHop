"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useToast } from "@/components/Toaster";
import { EmptyState, Field, LoadingBlock, Spinner } from "@/components/ui";
import { COMPLETION_EVIDENCE_MIN_LENGTH } from "@/lib/career";
import { errorMessage, fetchJson, patchJson, postJson } from "@/lib/client";
import type { CareerTask, CareerTaskStatus } from "@/lib/types";

interface CareerSuggestion {
  skill: string;
  targetRole: string;
  targetCity: string;
  activity: string;
  rationale: string;
}

interface CareerResponse {
  tasks: CareerTask[];
  suggestions: CareerSuggestion[];
  progress: { total: number; completed: number; inProgress: number };
  profileComplete: boolean;
}

const STATUS_LABELS: Record<CareerTaskStatus, string> = {
  suggested: "Suggested",
  in_progress: "In progress",
  completed: "Completed",
};

export default function CareerView() {
  const toast = useToast();
  const [result, setResult] = useState<{
    data: CareerResponse | null;
    error: string | null;
  }>({ data: null, error: null });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [evidenceDrafts, setEvidenceDrafts] = useState<Record<string, string>>({});
  const [evidenceErrors, setEvidenceErrors] = useState<Record<string, string>>({});
  const [savingAll, setSavingAll] = useState(false);

  const load = useCallback(
    () =>
      fetchJson<CareerResponse>("/api/career")
        .then((data) => {
          setResult({ data, error: null });
        })
        .catch((err: unknown) => {
          setResult({ data: null, error: errorMessage(err, "Could not load your career plan.") });
        }),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const patchTask = async (id: string, body: { status?: CareerTaskStatus; evidence?: string }) => {
    setBusyId(id);
    try {
      await patchJson(`/api/career/${id}`, body);
      await load();
      return true;
    } catch (err) {
      toast.push(errorMessage(err, "Could not update the task."), "error");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const completeTask = async (task: CareerTask) => {
    const evidence = (evidenceDrafts[task.id] ?? task.evidence).trim();
    if (evidence.length < COMPLETION_EVIDENCE_MIN_LENGTH) {
      setEvidenceErrors((current) => ({
        ...current,
        [task.id]: `Describe what you actually did — at least ${COMPLETION_EVIDENCE_MIN_LENGTH} characters. A skill is never marked complete without evidence.`,
      }));
      return;
    }
    setEvidenceErrors((current) => ({ ...current, [task.id]: "" }));
    const okResult = await patchTask(task.id, { status: "completed", evidence });
    if (okResult) toast.push(`Completed: ${task.skill}`, "success");
  };

  const saveSuggestions = async () => {
    setSavingAll(true);
    try {
      const outcome = await postJson<{ created: number; tasks: CareerTask[] }>("/api/career");
      toast.push(
        outcome.created > 0
          ? `Added ${outcome.created} task${outcome.created === 1 ? "" : "s"} to your plan`
          : "All suggestions are already in your plan",
        "success",
      );
      await load();
    } catch (err) {
      toast.push(errorMessage(err, "Could not save the suggestions."), "error");
    } finally {
      setSavingAll(false);
    }
  };

  if (result.error) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Career plan unavailable"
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
        <LoadingBlock label="Loading your career plan…" />
      </div>
    );
  }

  const percent =
    data.progress.total === 0
      ? 0
      : Math.round((data.progress.completed / data.progress.total) * 100);

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16 sm:p-6">
      <header>
        <h1 className="text-xl font-semibold sm:text-2xl">Career development</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Skill suggestions derived from real vacancies you match. A task only counts as complete
          when you record what you actually did.
        </p>
      </header>

      {!data.profileComplete ? (
        <div className="panel mt-4 flex flex-wrap items-center justify-between gap-3 bg-accent-soft/60 p-4">
          <p className="text-sm text-ink-soft">
            Suggestions are generic until your profile lists your skills and target roles.
          </p>
          <Link href="/profile" className="btn btn-sm btn-primary">
            Complete profile
          </Link>
        </div>
      ) : null}

      {/* Progress */}
      <section className="panel mt-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Your plan</h2>
          <span className="text-xs text-ink-faint">
            {data.progress.completed}/{data.progress.total} completed
          </span>
        </div>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-[#e7dfd1]"
          role="img"
          aria-label={`${percent}% of career tasks completed`}
        >
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-3 text-xs text-ink-soft">
          <span>{data.progress.inProgress} in progress</span>
          <span>{data.tasks.filter((t) => t.status === "suggested").length} suggested</span>
        </div>
      </section>

      {/* Tasks */}
      <section className="mt-4">
        <h2 className="mb-2 text-base font-semibold">Tasks</h2>
        {data.tasks.length === 0 ? (
          <div className="panel">
            <EmptyState
              title="No tasks yet"
              body="Save the suggestions below to build your plan — each one targets a skill employers actually ask for."
              icon={<span aria-hidden className="text-2xl">🌱</span>}
              action={
                <button className="btn btn-primary" onClick={() => void saveSuggestions()} disabled={savingAll}>
                  {savingAll ? <Spinner /> : null} Save suggestions to my plan
                </button>
              }
            />
          </div>
        ) : (
          <ul className="space-y-3">
            {data.tasks.map((task) => {
              const draft = evidenceDrafts[task.id] ?? task.evidence;
              return (
                <li key={task.id} className="panel p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-base font-semibold">{task.skill}</p>
                      <p className="text-sm text-ink-soft">
                        Target: {task.targetRole}
                        {task.rationale ? ` — ${task.rationale}` : ""}
                      </p>
                    </div>
                    <span
                      className="chip shrink-0"
                      data-active={task.status === "completed" ? "true" : undefined}
                    >
                      {STATUS_LABELS[task.status]}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-ink-soft">{task.activity}</p>

                  {task.status === "completed" ? (
                    <div className="mt-3 rounded-xl bg-primary-soft/70 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary-strong">
                        Evidence recorded
                      </p>
                      <p className="mt-1 text-sm text-ink-soft">{task.evidence}</p>
                    </div>
                  ) : (
                    <div className="mt-3">
                      {task.status === "suggested" ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          disabled={busyId === task.id}
                          onClick={() => void patchTask(task.id, { status: "in_progress" })}
                        >
                          {busyId === task.id ? <Spinner /> : null} Start this task
                        </button>
                      ) : (
                        <>
                          <Field
                            label="Evidence — what you actually did"
                            htmlFor={`evidence-${task.id}`}
                            error={evidenceErrors[task.id] ?? null}
                            hint={`At least ${COMPLETION_EVIDENCE_MIN_LENGTH} characters: a certificate, project, exercise or shadowing note.`}
                          >
                            <textarea
                              id={`evidence-${task.id}`}
                              className="input min-h-20 resize-y"
                              maxLength={1000}
                              value={draft}
                              onChange={(event) =>
                                setEvidenceDrafts((current) => ({
                                  ...current,
                                  [task.id]: event.target.value,
                                }))
                              }
                              placeholder="e.g. Completed the 25-hour SQL course and rebuilt the sales dashboard query end to end."
                            />
                          </Field>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              disabled={busyId === task.id}
                              onClick={() => void completeTask(task)}
                            >
                              {busyId === task.id ? <Spinner /> : null} Mark completed
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              disabled={busyId === task.id}
                              onClick={() => void patchTask(task.id, { status: "suggested" })}
                            >
                              Back to suggested
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Fresh suggestions */}
      {data.suggestions.length > 0 ? (
        <section className="mt-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Fresh suggestions</h2>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => void saveSuggestions()}
              disabled={savingAll}
            >
              {savingAll ? <Spinner /> : null} Save all to my plan
            </button>
          </div>
          <ul className="space-y-3">
            {data.suggestions.map((suggestion) => (
              <li key={`${suggestion.skill}-${suggestion.targetRole}`} className="panel p-4">
                <p className="text-sm font-semibold">
                  {suggestion.skill} → {suggestion.targetRole}
                </p>
                <p className="mt-1 text-sm text-ink-soft">{suggestion.activity}</p>
                <p className="mt-1.5 text-xs text-ink-faint">{suggestion.rationale}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="mt-6 text-center text-xs text-ink-faint">
        Suggestions are transparent and rule-based: they quote real vacancies, never guessed skill
        levels. Nothing here is shared with employers.
      </p>
    </div>
  );
}
