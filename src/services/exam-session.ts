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

const RETRYABLE = ["unavailable", "deadline-exceeded", "internal", "unknown", "resource-exhausted"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Retries busy/network failures with exponential backoff and full jitter, so thousands of
 * students hitting a busy server at the same second don't all retry in lockstep.
 * Only for calls the server treats as idempotent (start resumes, submit returns the same report).
 */
async function withRetry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const code = String((err as { code?: string })?.code || "").replace(/^functions\//, "");
      if (!RETRYABLE.includes(code) || i === tries - 1) break;
      await sleep(Math.random() * 1000 * 2 ** (i + 1)); // up to 2s, 4s, 8s
    }
  }
  throw lastErr;
}

/** Timer-end submissions are spread over this window (well inside the server's 2-minute grace). */
const AUTO_SUBMIT_SPREAD_MS = 20000;

export async function startExamSession(examId: string): Promise<ExamSessionState> {
  const call = httpsCallable<{ examId: string }, any>(functions, "startExamAttempt", { timeout: 60000 });
  const clientBefore = Date.now();
  try {
    const { data } = await withRetry(() => call({ examId }));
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
  options: { disqualified?: boolean; disqualificationReason?: string } = {},
  autoSubmit = false
): Promise<SubmitResult> {
  const call = httpsCallable<any, SubmitResult>(functions, "submitExamAttempt", { timeout: 60000 });
  // A whole class hits zero at the same second: spread those submissions out.
  if (autoSubmit) await sleep(Math.random() * AUTO_SUBMIT_SPREAD_MS);
  try {
    // Retries are safe: the server returns the existing report on repeat submissions.
    const { data } = await withRetry(() => call({ attemptId, ...progress, ...options }), 5);
    return data;
  } catch (err) {
    throw toSessionError(err);
  }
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
