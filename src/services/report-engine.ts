import type {
  Exam,
  Question,
  User,
  ExamAttempt,
  Report,
  DetailedQuestionAnalysis,
} from "../types";
import { evaluateQuestionAnswer } from "../utils/answer-evaluator";
import { normalizeGrade } from "../utils/grade-normalizer";

/**
 * Authoritative Single-Source Report Engine for ZeePrep.
 *
 * Pure and deterministic: no I/O, no clock reads except through `timing`.
 * The same module is bundled into Cloud Functions (functions/shared/report-engine.js),
 * which is where production scores are computed. Clients may run it for previews only.
 *
 * Scoring rules:
 *  - The attempt's questionsSnapshot is the only source of truth for questions.
 *  - Correct answer: +marks (default 1).
 *  - Wrong answer: -negativeMarks, only when exam.negativeMarkingEnabled is true
 *    (question.negativeMarks, falling back to exam.negativeMarksPerQuestion, else 0).
 *  - Unanswered: 0.
 *  - Final obtained marks are clamped to [0, totalMarks] (non-negative dynamic marks).
 */

export class ReportIntegrityError extends Error {
  constructor(message: string, public details: any) {
    super(message);
    this.name = "ReportIntegrityError";
  }
}

export interface CalculatedReportResult {
  attempt: ExamAttempt;
  report: Report;
  integrityValid: boolean;
}

export interface ReportTiming {
  /** ISO timestamp when the attempt started (server time when available). */
  startedAt?: string;
  /** ISO timestamp when the attempt was submitted (server time when available). */
  submittedAt?: string;
}

export interface ReportOptions {
  timing?: ReportTiming;
  /** Explicit attempt/report document id. Defaults to buildAttemptId(). */
  attemptId?: string;
  markedForReview?: string[];
  revisitedQuestions?: string[];
}

function safeMarks(value: unknown, fallback: number): number {
  const n = Number(value);
  return value !== undefined && value !== null && value !== "" && Number.isFinite(n) ? n : fallback;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Deterministic attempt/report document id: `${uid}_${examId}` then `_att2`, `_att3`... */
export function buildAttemptId(studentId: string, examId: string, attemptNumber: number): string {
  const cleanStudent = (studentId || "student").replace(/[^a-zA-Z0-9_-]/g, "");
  const cleanExam = (examId || "exam").replace(/[^a-zA-Z0-9_-]/g, "");
  const suffix = attemptNumber <= 1 ? "" : `_att${attemptNumber}`;
  return `${cleanStudent}_${cleanExam}${suffix}`;
}

export function calculateExamReport(
  exam: Exam,
  questionsSnapshot: Question[],
  user: User,
  answers: Record<string, any>,
  timeSpentPerQuestion: Record<string, number> = {},
  attemptNum: number = 1,
  options: ReportOptions = {}
): CalculatedReportResult {
  const totalQuestions = questionsSnapshot.length;

  if (totalQuestions === 0) {
    throw new ReportIntegrityError("Cannot calculate report for 0 questions", {
      examId: exam.id,
      studentId: user.uid,
    });
  }

  const negativeMarkingOn = Boolean((exam as any).negativeMarkingEnabled);
  const examNegative = safeMarks((exam as any).negativeMarksPerQuestion, 0);
  const safeAnswers = answers || {};
  const safeTimes = timeSpentPerQuestion || {};

  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  let rawObtained = 0;
  let negativeTotal = 0;
  let maxTimeSecs = -1;
  let maxTimeQuestionObj = undefined as Report["mostTimeSpentQuestion"];
  let totalTimeSpentSeconds = 0;

  const detailedAnalysis: DetailedQuestionAnalysis[] = questionsSnapshot.map((q, idx) => {
    const studentAns = safeAnswers[q.id];
    const evaluation = evaluateQuestionAnswer(studentAns, q);

    const qMarks = Math.max(0, safeMarks(q.marks, 1));
    const qNegative = negativeMarkingOn ? Math.max(0, safeMarks(q.negativeMarks, examNegative)) : 0;

    let awardedMarks = 0;
    if (evaluation.isCorrect) {
      correctCount++;
      awardedMarks = qMarks;
    } else if (evaluation.isAnswered) {
      wrongCount++;
      awardedMarks = -qNegative;
      negativeTotal += qNegative;
    } else {
      unansweredCount++;
    }
    rawObtained += awardedMarks;

    const tSpent = Math.max(0, Math.round(safeMarks(safeTimes[q.id], 0)));
    totalTimeSpentSeconds += tSpent;

    const anyQ = q as any;
    const qText = String(anyQ.text || anyQ.questionText || anyQ.question || `Question ${idx + 1}`).trim();
    const topicStr = String(q.topic || anyQ.topicId || exam.subject || "General").trim();

    if (tSpent > maxTimeSecs) {
      maxTimeSecs = tSpent;
      maxTimeQuestionObj = {
        questionId: q.id,
        questionNumber: idx + 1,
        questionText: qText,
        topic: topicStr,
        timeSpentSeconds: tSpent,
      };
    }

    return {
      questionId: q.id,
      questionNumber: idx + 1,
      questionText: qText,
      correctAnswer: evaluation.canonicalCorrectAnswer,
      studentAnswer: evaluation.canonicalStudentAnswer,
      isCorrect: evaluation.isCorrect,
      isUnanswered: !evaluation.isAnswered,
      marks: qMarks,
      maxMarks: qMarks,
      negativeMarks: qNegative,
      awardedMarks: round2(awardedMarks),
      timeSpentSeconds: tSpent,
      chapter: q.chapter || anyQ.chapterId || "",
      topic: topicStr,
      level: q.level || "level1",
      difficulty: (q as any).difficulty ?? null,
      explanation: q.explanation || "",
    } as DetailedQuestionAnalysis;
  });

  const invariantSum = correctCount + wrongCount + unansweredCount;
  if (invariantSum !== totalQuestions || detailedAnalysis.length !== totalQuestions) {
    throw new ReportIntegrityError("Report Invariant Violation: correct + wrong + unanswered != totalQuestions", {
      examId: exam.id,
      studentId: user.uid,
      totalQuestions,
      correctCount,
      wrongCount,
      unansweredCount,
    });
  }

  const totalPossibleMarks = round2(
    questionsSnapshot.reduce((sum, q) => sum + Math.max(0, safeMarks(q.marks, 1)), 0)
  );
  const obtainedMarks = round2(Math.min(totalPossibleMarks, Math.max(0, rawObtained)));
  const percentage = totalPossibleMarks > 0 ? Math.round((obtainedMarks / totalPossibleMarks) * 100) : 0;

  const passingPct = safeMarks((exam as any).passingPercentage, NaN);
  const passMark = Number.isFinite(passingPct) && passingPct > 0
    ? (totalPossibleMarks * passingPct) / 100
    : safeMarks(exam.passingMarks, 0) > 0
    ? safeMarks(exam.passingMarks, 0)
    : Math.ceil(totalPossibleMarks * 0.33);
  const passed = obtainedMarks >= passMark;

  const accuracy = Math.round((correctCount / Math.max(1, correctCount + wrongCount)) * 100);

  // Time taken = time actually spent on the questions (client tally), so a student who
  // leaves and resumes is not charged for the gap. The server's start-to-submit window
  // caps it (a client cannot claim more) and is the fallback when no tally was sent.
  const startedAt = options.timing?.startedAt || new Date().toISOString();
  const submittedAt = options.timing?.submittedAt || new Date().toISOString();
  const elapsed = Math.round((Date.parse(submittedAt) - Date.parse(startedAt)) / 1000);
  const hasWindow = !!(options.timing?.startedAt && options.timing?.submittedAt) && Number.isFinite(elapsed) && elapsed >= 0;
  const timeSpentSeconds = !hasWindow
    ? totalTimeSpentSeconds
    : totalTimeSpentSeconds > 0 ? Math.min(totalTimeSpentSeconds, elapsed) : elapsed;

  const docId = options.attemptId || buildAttemptId(user.uid, exam.id, attemptNum);

  const mostTimeSpentQuestion = maxTimeQuestionObj && maxTimeSecs > 0 ? maxTimeQuestionObj : undefined;
  const mostTimeSpentTopic = mostTimeSpentQuestion?.topic || exam.subject || "General";
  const anyUser = user as any;
  const anyExam = exam as any;
  const grade = normalizeGrade(user.grade || exam.grade) || "";

  const attempt: ExamAttempt = {
    id: docId,
    examId: exam.id,
    studentId: user.uid,
    studentName: user.name || "Student",
    studentEmail: user.email || "",
    status: "submitted",
    attemptNumber: attemptNum,
    maxAttempts: exam.maxAttempts || 1,
    answers: safeAnswers,
    markedForReview: options.markedForReview || [],
    revisitedQuestions: options.revisitedQuestions || [],
    timeSpentPerQuestion: safeTimes,
    totalTimeSpentSeconds: timeSpentSeconds,
    score: obtainedMarks,
    percentage,
    passed,
    startedAt,
    submittedAt,
  };

  const report: Report = {
    id: docId,
    attemptId: docId,
    examId: exam.id,
    examTitle: exam.title || "Assessment",
    subject: exam.subject || "",
    schoolId: anyUser.schoolId || anyExam.schoolId || "",
    schoolName: anyUser.schoolName || "",
    teacherId: anyExam.teacherId || exam.createdBy || "",
    studentId: user.uid,
    studentName: user.name || "Student",
    studentEmail: user.email || "",
    attemptNumber: attemptNum,
    maxAttempts: exam.maxAttempts || 1,
    board: user.board || exam.board || "",
    grade,
    section: user.section || exam.section || "",
    stream: user.stream || exam.stream || "",
    totalMarks: totalPossibleMarks,
    obtainedMarks,
    negativeMarksApplied: round2(negativeTotal),
    negativeMarkingEnabled: negativeMarkingOn,
    percentage,
    passed,
    totalQuestions,
    correctAnswers: correctCount,
    incorrectAnswers: wrongCount,
    unattempted: unansweredCount,
    attemptedQuestions: correctCount + wrongCount,
    timeSpentSeconds,
    accuracy,
    detailedAnalysis,
    mostTimeSpentQuestion,
    mostTimeSpentTopic,
    startedAt,
    submittedAt,
    createdAt: submittedAt,
  } as Report;

  if (
    !Number.isFinite(percentage) ||
    percentage < 0 ||
    percentage > 100 ||
    obtainedMarks > totalPossibleMarks ||
    obtainedMarks < 0
  ) {
    throw new ReportIntegrityError("Report Integrity Check Failed: invalid numerical score or percentage", {
      percentage,
      obtainedMarks,
      totalPossibleMarks,
    });
  }

  // Firestore rejects `undefined` field values (the web SDK throws on setDoc). Remove them so
  // a report can always be persisted, e.g. when no per-question time was recorded.
  return { attempt: stripUndefined(attempt), report: stripUndefined(report), integrityValid: true };
}

/** Recursively removes keys whose value is undefined (arrays and plain objects only). */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => stripUndefined(v)) as unknown as T;
  }
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}
