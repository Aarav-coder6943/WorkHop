import { ApiError, apiRole, handler, ok, readBody } from "@/lib/api";
import { getStore } from "@/lib/db";
import { buildInterviewQuestions } from "@/lib/interview";
import { interviewStartSchema } from "@/lib/validation";

/**
 * POST /api/interviews — start (or resume) a text-based preliminary interview.
 * Requires the candidate's explicit consent, which is stored with the session
 * and mirrored on the profile.
 */
export const POST = handler(async (request) => {
  const user = await apiRole("candidate");
  const input = await readBody(request, interviewStartSchema);
  const store = getStore();

  const applicationId = input.applicationId;
  if (!applicationId) throw new ApiError(400, "applicationId is required");

  const application = store.getApplication(applicationId);
  if (!application || application.candidateUserId !== user.id) {
    throw new ApiError(404, "Application not found");
  }

  const job = store.getJob(application.jobId);
  if (!job) throw new ApiError(404, "Job not found");
  if (!job.interviewEnabled) {
    throw new ApiError(409, "AI preliminary interviews are not enabled for this vacancy");
  }

  const existing = store.getInterviewSessionByApplication(application.id);
  if (existing) {
    return ok({
      session: existing,
      questions: store.listInterviewQuestions(existing.id),
      answers: store.getInterviewAnswers(existing.id),
      resumed: true,
    });
  }

  if (!input.consent) throw new ApiError(400, "Consent is required");

  const profile = store.getCandidateProfile(user.id);
  const session = store.createInterviewSession({
    applicationId: application.id,
    jobId: job.id,
    candidateUserId: user.id,
    consentGiven: true,
  });
  const questions = store.createInterviewQuestions(
    session.id,
    buildInterviewQuestions(job, profile?.fullName ?? ""),
  );
  store.upsertCandidateProfile(user.id, { aiInterviewConsent: true });

  return ok({ session, questions, answers: [], resumed: false });
});
