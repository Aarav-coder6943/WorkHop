"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { useToast } from "@/components/Toaster";
import { EmptyState, Field, LoadingBlock, Spinner } from "@/components/ui";
import { errorMessage, fetchJson, postJson, ApiClientError } from "@/lib/client";
import { formatDate } from "@/lib/format";
import type {
  InterviewQuestion,
  InterviewReport,
  InterviewSession,
  Job,
} from "@/lib/types";

interface InterviewState {
  session: InterviewSession;
  job: Job | null;
  questions: InterviewQuestion[];
  answers: Array<{ id: string; questionId: string; answer: string }>;
  report: InterviewReport | null;
}

type Stage = "loading" | "consent" | "questions" | "report" | "error";

const RECOMMENDATION_LABELS: Record<InterviewReport["recommendation"], string> = {
  proceed: "Proceed — evidence supports this candidate",
  review: "Review — mixed evidence",
  not_enough_evidence: "Not enough evidence",
};

export default function InterviewView({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const [stage, setStage] = useState<Stage>("loading");
  const [state, setState] = useState<InterviewState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [starting, setStarting] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      fetchJson<{
        session: InterviewSession;
        job: Job | null;
        questions: InterviewQuestion[];
        answers: Array<{ id: string; questionId: string; answer: string }>;
        report: InterviewReport | null;
      }>(`/api/interviews/${id}`)
        .then((data) => {
          // Clamp: never index past the last question if progress is complete.
          const current = Math.max(
            0,
            Math.min(data.session.currentQuestion, data.questions.length - 1),
          );
          const currentQuestion = data.questions[current];
          const existing = currentQuestion
            ? (data.answers.find((answer) => answer.questionId === currentQuestion.id)?.answer ??
              "")
            : "";
          setState({
            ...data,
            session: { ...data.session, currentQuestion: current },
          });
          setDraft(existing);
          setStage(data.report || data.session.status === "completed" ? "report" : "questions");
          setError(null);
        })
        .catch((err: unknown) => {
          if (err instanceof ApiClientError && err.status === 404) {
            // No session for this id: it is the application id → consent screen.
            setState(null);
            setStage("consent");
            setError(null);
            return;
          }
          setError(errorMessage(err, "Could not load this interview."));
          setStage("error");
        }),
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const start = async () => {
    if (!consent) return;
    setStarting(true);
    try {
      const outcome = await postJson<{
        session: InterviewSession;
        questions: InterviewQuestion[];
        resumed: boolean;
      }>("/api/interviews", { consent: true, applicationId: id });
      toast.push(
        outcome.resumed ? "Resuming your interview" : "Interview started — consent recorded",
        "success",
      );
      router.replace(`/interview/${outcome.session.id}`);
      await load();
    } catch (err) {
      toast.push(errorMessage(err, "Could not start the interview."), "error");
    } finally {
      setStarting(false);
    }
  };

  const saveAnswer = async (finishAfter: boolean) => {
    if (!state) return;
    const index = Math.min(state.session.currentQuestion, state.questions.length - 1);
    const question = state.questions[index];
    if (!question) return;
    setBusy(true);
    try {
      const outcome = await postJson<{ session: InterviewSession }>(
        `/api/interviews/${state.session.id}/answers`,
        { questionId: question.id, answer: draft },
      );
      const nextIndex = Math.min(outcome.session.currentQuestion, state.questions.length);
      const current = Math.min(nextIndex, state.questions.length - 1);
      const nextQuestion = state.questions[current];
      const nextExisting =
        nextIndex >= state.questions.length
          ? ""
          : (state.answers.find((answer) => answer.questionId === nextQuestion?.id)?.answer ?? "");
      setState({
        ...state,
        session: { ...outcome.session, currentQuestion: nextIndex },
        answers: [
          ...state.answers.filter((answer) => answer.questionId !== question.id),
          { id: question.id, questionId: question.id, answer: draft },
        ],
      });
      setDraft(nextExisting);
      if (finishAfter && nextIndex >= state.questions.length) await complete();
    } catch (err) {
      toast.push(errorMessage(err, "Could not save your answer."), "error");
    } finally {
      setBusy(false);
    }
  };

  const complete = async () => {
    if (!state) return;
    setBusy(true);
    try {
      const outcome = await postJson<{
        session: InterviewSession;
        report: InterviewReport | null;
        advisory: boolean;
      }>(`/api/interviews/${state.session.id}/complete`);
      setState({
        ...state,
        session: outcome.session,
        report: outcome.report,
      });
      setStage("report");
      toast.push("Interview complete — report generated", "success");
    } catch (err) {
      toast.push(errorMessage(err, "Could not generate the report yet."), "error");
    } finally {
      setBusy(false);
    }
  };

  // ---- Error ---------------------------------------------------------------
  if (stage === "error") {
    return (
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <div className="panel">
          <EmptyState
            title="Interview unavailable"
            body={error ?? "Something went wrong."}
            action={
              <Link href="/applications" className="btn btn-primary">
                Back to applications
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  // ---- Loading -------------------------------------------------------------
  if (stage === "loading") {
    return (
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <LoadingBlock label="Loading interview…" />
      </div>
    );
  }

  // ---- Consent -------------------------------------------------------------
  if (stage === "consent") {
    return (
      <div className="mx-auto max-w-2xl p-4 pb-16 sm:p-6">
        <div className="panel p-5 sm:p-6">
          <span className="chip" data-active="true">
            Step 1 of 3 · Consent
          </span>
          <h1 className="mt-3 text-xl font-semibold">AI preliminary text interview</h1>
          <p className="mt-2 text-sm text-ink-soft">
            A short set of job-related questions you answer in text, at your own pace. Your answers
            are stored with your application and turned into an advisory report for the employer.
          </p>

          <ul className="mt-4 space-y-2.5">
            {[
              "Questions are only about the job: skills, experience, scenarios and availability.",
              "The report quotes your own answers as evidence — you can read everything the employer sees.",
              "The report is advisory. A human decides; it is never an automatic rejection.",
              "No protected characteristics are assessed — never appearance, accent, age, health, beliefs or personality inferences.",
              "You can stop at any time by leaving; progress is saved as you go.",
            ].map((item) => (
              <li key={item} className="flex gap-2.5 text-sm text-ink-soft">
                <span aria-hidden className="mt-0.5 text-primary">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl bg-surface-muted p-4">
            <input
              type="checkbox"
              className="mt-1 size-4 accent-[#596747]"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span className="text-sm">
              I consent to this preliminary interview being recorded and summarised for the
              employer. I understand it is advisory and I can withdraw my application at any time.
            </span>
          </label>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              className="btn btn-primary"
              onClick={() => void start()}
              disabled={!consent || starting}
            >
              {starting ? <Spinner /> : null} Start interview
            </button>
            <Link href="/applications" className="btn btn-ghost">
              Not now
            </Link>
          </div>
          <p className="mt-3 text-xs text-ink-faint">
            Consent is stored with your interview session and mirrored on your profile (you can
            revoke it there for future sessions).
          </p>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <LoadingBlock label="Loading interview…" />
      </div>
    );
  }

  // ---- Report --------------------------------------------------------------
  if (stage === "report") {
    const report = state.report;
    return (
      <div className="mx-auto max-w-2xl p-4 pb-16 sm:p-6">
        <div className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="chip" data-active="true">
              Step 3 of 3 · Report
            </span>
            <span className="text-xs text-ink-faint">
              {report ? `Generated ${formatDate(report.createdAt)}` : ""}
            </span>
          </div>

          {report ? (
            <>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold">Your interview report</h1>
                <span className="chip" data-active="true">
                  {RECOMMENDATION_LABELS[report.recommendation]}
                </span>
              </div>
              <p className="mt-2 text-sm text-ink-soft">{report.summary}</p>

              {report.strengths.length > 0 ? (
                <section className="mt-4">
                  <h2 className="text-sm font-semibold">Evidence of strengths</h2>
                  <ul className="mt-2 space-y-2">
                    {report.strengths.map((finding, index) => (
                      <li key={`s-${index}`} className="rounded-xl bg-surface-muted p-3">
                        <p className="text-sm font-semibold">{finding.title}</p>
                        <p className="mt-0.5 text-sm italic text-ink-soft">“{finding.evidence}”</p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {report.gaps.length > 0 ? (
                <section className="mt-4">
                  <h2 className="text-sm font-semibold">Areas needing clarification</h2>
                  <ul className="mt-2 space-y-2">
                    {report.gaps.map((finding, index) => (
                      <li key={`g-${index}`} className="rounded-xl bg-surface-muted p-3">
                        <p className="text-sm font-semibold">{finding.title}</p>
                        <p className="mt-0.5 text-sm italic text-ink-soft">“{finding.evidence}”</p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-3 text-xs text-ink-faint">
                <span>Evidence coverage: {Math.round(report.evidenceCoverage * 100)}%</span>
                <span aria-hidden>·</span>
                <span>{report.generatedBy === "ai" ? "Written by the configured LLM" : "Rule-based"}</span>
                <span aria-hidden>·</span>
                <span>Advisory only</span>
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm text-ink-soft">
              The interview is complete. The report is being generated — if it is not here yet,
              check back in a moment.
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={`/applications/${state.session.applicationId}`} className="btn btn-primary">
              Back to my application
            </Link>
            <Link href="/applications" className="btn btn-ghost">
              All applications
            </Link>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-ink-faint">
          This report is shared with the employer for this vacancy only. It quotes your own
          answers and never assesses protected characteristics.
        </p>
      </div>
    );
  }

  // ---- Questions -----------------------------------------------------------
  const total = state.questions.length;
  const rawIndex = state.session.currentQuestion;
  const index = Math.min(rawIndex, total - 1);
  const question = state.questions[index];
  const allAnswered = rawIndex >= total;
  const answeredCount = Math.min(rawIndex, total);
  const progress = total === 0 ? 0 : Math.round((answeredCount / total) * 100);
  const tooShort = draft.trim().length > 0 && draft.trim().length < 10;

  return (
    <div className="mx-auto max-w-2xl p-4 pb-16 sm:p-6">
      <div className="panel p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="chip" data-active="true">
            Step 2 of 3 · Questions
          </span>
          <span className="text-xs text-ink-faint">
            {answeredCount} of {total} answered
          </span>
        </div>

        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-[#e7dfd1]"
          role="img"
          aria-label={`${progress}% of questions answered`}
        >
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
        </div>

        <p className="mt-3 text-sm text-ink-soft">
          {state.job ? `Preliminary interview for ${state.job.title}` : "Preliminary interview"}
        </p>

        {allAnswered || !question ? (
          <>
            <h1 className="mt-3 text-xl font-semibold">You have answered every question</h1>
            <p className="mt-2 text-sm text-ink-soft">
              Finish to generate the advisory report. You can review it immediately, and the
              employer sees exactly the same text.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn btn-primary" onClick={() => void complete()} disabled={busy}>
                {busy ? <Spinner /> : null} Finish & generate report
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setDraft("");
                  setState({
                    ...state,
                    session: { ...state.session, currentQuestion: Math.max(0, total - 1) },
                  });
                }}
              >
                Review answers
              </button>
            </div>
          </>
        ) : (
          <>
            <h1 className="mt-3 text-xl font-semibold">
              Question {index + 1}
              <span className="text-base font-normal text-ink-soft"> of {total}</span>
            </h1>
            <p className="mt-2 text-base leading-relaxed">{question.question}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="chip">{question.category}</span>
              <span className="chip">{draft.trim().length} characters</span>
              {tooShort ? <span className="chip">answers under 10 characters count as blank</span> : null}
            </div>

            <div className="mt-3">
              <Field
                label="Your answer"
                htmlFor="interview-answer"
                hint="Concrete examples beat adjectives. Your words are quoted as evidence in the report."
              >
                <textarea
                  id="interview-answer"
                  className="input min-h-36 resize-y"
                  maxLength={4000}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="I handled this by…"
                />
              </Field>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                className="btn btn-primary"
                onClick={() => void saveAnswer(rawIndex + 1 >= total)}
                disabled={busy}
              >
                {busy ? <Spinner /> : null} {rawIndex + 1 >= total ? "Save & finish" : "Save & next"}
              </button>
              {rawIndex + 1 < total ? (
                <button className="btn btn-ghost" onClick={() => void complete()} disabled={busy}>
                  Finish early
                </button>
              ) : null}
            </div>
            <p className="mt-2 text-xs text-ink-faint">
              Progress is saved with every answer — leaving and coming back resumes exactly here.
            </p>
          </>
        )}
      </div>

      <div className="panel mt-4 p-4">
        <p className="text-xs text-ink-soft">
          <span className="font-semibold">All questions:</span>
        </p>
        <ol className="mt-2 space-y-1 text-xs text-ink-soft">
          {state.questions.map((item, i) => (
            <li key={item.id} className="flex gap-2">
              <span
                className={`font-semibold ${i < answeredCount ? "text-primary-strong" : "text-ink-faint"}`}
              >
                {i < answeredCount ? "✓" : i + 1}
              </span>
              <span className="min-w-0 truncate">{item.question}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
