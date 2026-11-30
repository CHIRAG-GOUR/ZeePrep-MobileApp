/**
 * Website client for the server-authoritative exam lifecycle (Cloud Functions in the
 * ZeePrep mobile repository: functions/lib/exam-lifecycle.js). The mobile app uses the same
 * functions, so a student's attempt, score and report are identical on both platforms.
 *
 *   startExamSession(examId)  -> creates or resumes the attempt; returns questions without answer keys
 *   autosaveExamSession(...)  -> rules-guarded update of examAttempts/{attemptId}
 *   submitExamSession(...)    -> server scores the frozen snapshot; idempotent
 */
import { doc, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "@/lib/firebase";

export interface ExamSessionState {
  attemptId: string;
  attemptNumber: number;
  status: "in_progress" | "submitted";
  startedAt: string;
  deadlineAt: string;
  /** serverNow - clientNow at the time of the call, in ms. */
  clockOffsetMs: number;
  answers: Record<string, string | number | string[]>;
  markedForReview: string[];
  revisitedQuestions: string[];
  timeSpentPerQuestion: Record<string, number>;
  questions: Record<string, unknown>[];
  resumed: boolean;
}

export interface ExamProgress {
  answers: Record<string, string | number | string[]>;
  markedForReview: string[];
  revisitedQuestions: string[];
  timeSpentPerQuestion: Record<string, number>;
  currentQuestionIndex?: number;
}

export class ExamSessionError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = "ExamSessionError";
  }
}

function toSessionError(err: unknown): ExamSessionError {
  const e = err as { code?: string; message?: string };
  const code = String(e?.code || "unknown").replace(/^functions\//, "");
  const friendly: Record<string, string> = {
    unauthenticated: "Your session expired. Please sign in again.",
    "permission-denied": e?.message || "You are not allowed to take this exam.",
    "resource-exhausted": e?.message || "You have used all attempts for this exam.",
    "failed-precondition": e?.message || "This exam is not available right now.",
    "not-found": e?.message || "This exam could not be found.",
    unavailable: "Network unavailable. Check your connection and try again.",
    "deadline-exceeded": "The server took too long to respond. Please try again.",
    internal: "Something went wrong on our side. Please try again.",
  };
  return new ExamSessionError(friendly[code] || e?.message || "Unexpected error", code);
}

export async function startExamSession(examId: string): Promise<ExamSessionState> {
  const call = httpsCallable<{ examId: string }, Omit<ExamSessionState, "clockOffsetMs"> & { serverNow: string }>(
    functions,
    "startExamAttempt",
    { timeout: 60000 }
  );
  const before = Date.now();
  try {
    const { data } = await call({ examId });
    const after = Date.now();
    const serverNow = Date.parse(data.serverNow);
    const clockOffsetMs = Number.isFinite(serverNow) ? serverNow - Math.round((before + after) / 2) : 0;
    return { ...data, clockOffsetMs };
  } catch (err) {
    throw toSessionError(err);
  }
}

/** Seconds left on the authoritative server clock. */
export function remainingSecondsFor(session: Pick<ExamSessionState, "deadlineAt" | "clockOffsetMs">, nowMs = Date.now()): number {
  const deadline = Date.parse(session.deadlineAt);
  if (!Number.isFinite(deadline)) return 0;
  return Math.max(0, Math.floor((deadline - (nowMs + session.clockOffsetMs)) / 1000));
}

export async function autosaveExamSession(attemptId: string, progress: ExamProgress): Promise<void> {
  await updateDoc(doc(db, "examAttempts", attemptId), {
    answers: progress.answers,
    markedForReview: progress.markedForReview,
    revisitedQuestions: progress.revisitedQuestions,
    timeSpentPerQuestion: progress.timeSpentPerQuestion,
    currentQuestionIndex: progress.currentQuestionIndex ?? 0,
    clientSavedAt: new Date().toISOString(),
  });
}

export interface SubmitResult {
  reportId: string;
  alreadySubmitted: boolean;
  late?: boolean;
}

export async function submitExamSession(
  attemptId: string,
  progress: ExamProgress,
  options: { disqualified?: boolean; disqualificationReason?: string } = {}
): Promise<SubmitResult> {
  const call = httpsCallable<Record<string, unknown>, SubmitResult>(functions, "submitExamAttempt", { timeout: 60000 });
  let lastErr: unknown;
  // Safe to retry: the server returns the existing report for a repeated submission.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { data } = await call({ attemptId, ...progress, ...options });
      return data;
    } catch (err) {
      lastErr = err;
      const code = String((err as { code?: string })?.code || "").replace(/^functions\//, "");
      if (!["unavailable", "deadline-exceeded", "internal", "unknown"].includes(code)) break;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
  throw toSessionError(lastErr);
}

/** Login ID -> sign-in email, resolved on the server (user profiles are not public). */
export async function resolveLoginIdToEmail(loginId: string): Promise<string | null> {
  const clean = String(loginId || "").trim();
  if (!clean) return null;
  try {
    const call = httpsCallable<{ loginId: string }, { email: string }>(functions, "resolveLoginId");
    const { data } = await call({ loginId: clean });
    return data?.email || null;
  } catch (err) {
    const code = String((err as { code?: string })?.code || "");
    if (code.includes("not-found") || code.includes("invalid-argument")) return null;
    throw err;
  }
}
