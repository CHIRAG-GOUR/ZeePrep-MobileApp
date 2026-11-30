/**
 * Client side of the server-authoritative exam lifecycle (functions/lib/exam-lifecycle.js).
 *
 *   startExamSession(examId)     -> callable startExamAttempt (creates or resumes an attempt)
 *   autosaveExamSession(...)     -> direct Firestore update of examAttempts/{id} (rules-guarded,
 *                                   queued offline by the SDK)
 *   submitExamSession(...)       -> callable submitExamAttempt (scores on the server, idempotent)
 *
 * Timing is derived from server timestamps: remaining = deadlineAt - (now + clockOffset).
 */
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { db, functions } from "../lib/firebase";
import type { Question, Report } from "../types";

export interface ExamSessionState {
  attemptId: string;
  attemptNumber: number;
  status: "in_progress" | "submitted";
  startedAt: string;
  deadlineAt: string;
  /** serverNow - clientNow at the time of the call, in ms. */
  clockOffsetMs: number;
  answers: Record<string, any>;
  markedForReview: string[];
  revisitedQuestions: string[];
  timeSpentPerQuestion: Record<string, number>;
  questions: Question[];
  resumed: boolean;
}

export interface ExamProgress {
  answers: Record<string, any>;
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

function toSessionError(err: any): ExamSessionError {
  const raw = String(err?.code || "unknown").replace(/^functions\//, "");
  const friendly: Record<string, string> = {
    unauthenticated: "Your session expired. Please sign in again.",
    "permission-denied": err?.message || "You are not allowed to take this exam.",
    "resource-exhausted": err?.message || "You have used all attempts for this exam.",
    "failed-precondition": err?.message || "This exam is not available right now.",
    "not-found": err?.message || "This exam could not be found.",
    unavailable: "Network unavailable. Check your connection and try again.",
    "deadline-exceeded": "The server took too long to respond. Please try again.",
    internal: "Something went wrong on our side. Please try again.",
  };
  return new ExamSessionError(friendly[raw] || err?.message || "Unexpected error", raw);
}

export async function startExamSession(examId: string): Promise<ExamSessionState> {
  const call = httpsCallable<{ examId: string }, any>(functions, "startExamAttempt", { timeout: 60000 });
  const clientBefore = Date.now();
  try {
    const { data } = await call({ examId });
    const clientAfter = Date.now();
    const serverNow = Date.parse(data.serverNow);
    const clockOffsetMs = Number.isFinite(serverNow) ? serverNow - Math.round((clientBefore + clientAfter) / 2) : 0;
    return { ...data, clockOffsetMs } as ExamSessionState;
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
  const call = httpsCallable<any, SubmitResult>(functions, "submitExamAttempt", { timeout: 60000 });
  // Retries are safe: the server returns the existing report on repeat submissions.
  let lastErr: any;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { data } = await call({ attemptId, ...progress, ...options });
      return data;
    } catch (err: any) {
      lastErr = err;
      const code = String(err?.code || "").replace(/^functions\//, "");
      if (!["unavailable", "deadline-exceeded", "internal", "unknown"].includes(code)) break;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
  throw toSessionError(lastErr);
}

export async function fetchReportById(reportId: string): Promise<Report | null> {
  const snap = await getDoc(doc(db, "reports", reportId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Report) : null;
}

// ─── Local crash-recovery copy (survives app kill before autosave reaches the server) ───
const LOCAL_KEY_PREFIX = "zeeprep_attempt_progress_";

function localKey(attemptId: string) {
  return `${LOCAL_KEY_PREFIX}${attemptId}`.replace(/[^A-Za-z0-9._-]/g, "_");
}

export async function saveLocalProgress(attemptId: string, progress: ExamProgress): Promise<void> {
  const value = JSON.stringify({ ...progress, savedAt: Date.now() });
  try {
    if (Platform.OS === "web") localStorage.setItem(localKey(attemptId), value);
    else await SecureStore.setItemAsync(localKey(attemptId), value);
  } catch {
    // Local copy is best-effort; the server autosave is authoritative.
  }
}

export async function loadLocalProgress(attemptId: string): Promise<(ExamProgress & { savedAt: number }) | null> {
  try {
    const raw = Platform.OS === "web" ? localStorage.getItem(localKey(attemptId)) : await SecureStore.getItemAsync(localKey(attemptId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function clearLocalProgress(attemptId: string): Promise<void> {
  try {
    if (Platform.OS === "web") localStorage.removeItem(localKey(attemptId));
    else await SecureStore.deleteItemAsync(localKey(attemptId));
  } catch {
    // ignore
  }
}
