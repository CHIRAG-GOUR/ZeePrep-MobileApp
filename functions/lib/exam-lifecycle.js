"use strict";

/**
 * Server-authoritative exam lifecycle: start -> autosave (client, rules-guarded) -> submit.
 *
 * Guarantees
 *  - One stable document id per attempt (`${uid}_${examId}`, `_att2`, ...), shared by
 *    examAttempts/{id} and reports/{id}.
 *  - The question snapshot is frozen at start (examAttempts/{id}/private/snapshot) and is
 *    the only input used for scoring; later edits to the exam never change old reports.
 *  - Scores are computed here with the shared report engine; clients never write scores.
 *  - Submission is idempotent: a second submit returns the existing report.
 *  - maxAttempts and prerequisites are enforced inside a transaction.
 *  - Timing is based on server timestamps (startedAt/deadlineAt), never on a client timer.
 */

const admin = require("firebase-admin");
const { Timestamp, FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v1").https;
const { sameSchool } = require("./schools");
const { calculateExamReport, buildAttemptId, normalizeGrade, stripUndefined } = require("../shared/report-engine");

/** Answers received up to this long after the deadline are still accepted (network latency). */
const SUBMIT_GRACE_MS = 2 * 60 * 1000;
const MAX_ANSWER_LENGTH = 2000;
const STUDENT_EXAM_ROLES = new Set(["student", "superadmin"]);
const OPEN_EXAM_STATUSES = new Set(["published", "active", "live", "scheduled"]);

function db() {
  return admin.firestore();
}

function toMillis(value) {
  if (!value) return NaN;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (typeof value === "number") return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "object" && typeof value.seconds === "number") return value.seconds * 1000;
  return Date.parse(String(value));
}

function durationMinutes(exam) {
  const raw = Number(exam.durationMinutes ?? exam.duration ?? 60);
  return Number.isFinite(raw) && raw > 0 ? Math.min(raw, 24 * 60) : 60;
}

function maxAttemptsOf(exam) {
  if (exam.maxAttempts === "unlimited") return Infinity;
  const n = Number(exam.maxAttempts ?? 1);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

/** Strips answer keys and grading hints before questions are sent to a student. */
function sanitizeQuestionForStudent(q) {
  const {
    correctAnswer, correctOption, answer, answerIndex, explanation, solution, solutionSteps,
    isTeacherAuthority, createdBy, ...rest
  } = q;
  if (Array.isArray(rest.options)) {
    rest.options = rest.options.map((opt) => {
      if (opt && typeof opt === "object") {
        const { isCorrect, correct, ...optRest } = opt;
        return optRest;
      }
      return opt;
    });
  }
  return rest;
}

function sanitizeAnswers(raw, allowedIds) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const id of allowedIds) {
    if (!Object.prototype.hasOwnProperty.call(raw, id)) continue;
    const v = raw[id];
    if (typeof v === "string") {
      if (v.trim() !== "") out[id] = v.slice(0, MAX_ANSWER_LENGTH);
    } else if (typeof v === "number" && Number.isFinite(v)) {
      out[id] = v;
    } else if (Array.isArray(v)) {
      const list = v.filter((x) => typeof x === "string" || typeof x === "number").map((x) => String(x).slice(0, MAX_ANSWER_LENGTH));
      if (list.length > 0) out[id] = list.slice(0, 20);
    }
  }
  return out;
}

function sanitizeTimes(raw, allowedIds) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const id of allowedIds) {
    const n = Number(raw[id]);
    if (Number.isFinite(n) && n > 0) out[id] = Math.min(Math.round(n), 24 * 3600);
  }
  return out;
}

function sanitizeIdList(raw, allowedIds) {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set(allowedIds);
  return [...new Set(raw.filter((id) => typeof id === "string" && allowed.has(id)))];
}

// When a whole class starts an exam at once, each server instance reads its questions once
// instead of once per student. Keyed by the exam's last edit time, so an edited exam is never stale.
const QUESTION_CACHE_TTL_MS = 5 * 60 * 1000;
const questionCache = new Map(); // key -> { at, questions }

async function loadExamQuestions(exam, cacheKey) {
  if (Array.isArray(exam.questions) && exam.questions.length > 0) {
    return exam.questions.filter((q) => q && q.id).map((q) => ({ ...q }));
  }
  const ids = Array.isArray(exam.questionIds) ? exam.questionIds.filter((id) => typeof id === "string" && id) : [];
  if (ids.length === 0) return [];
  const hit = cacheKey && questionCache.get(cacheKey);
  if (hit && Date.now() - hit.at < QUESTION_CACHE_TTL_MS) return hit.questions.map((q) => ({ ...q }));
  const questions = await readQuestions(ids);
  if (cacheKey) {
    if (questionCache.size >= 50) questionCache.delete(questionCache.keys().next().value); // oldest first
    questionCache.set(cacheKey, { at: Date.now(), questions });
  }
  return questions.map((q) => ({ ...q }));
}

async function readQuestions(ids) {
  const refs = ids.map((id) => db().collection("questions").doc(id));
  const questions = [];
  for (let i = 0; i < refs.length; i += 300) {
    const snaps = await db().getAll(...refs.slice(i, i + 300));
    snaps.forEach((s) => {
      if (s.exists) questions.push({ ...s.data(), id: s.id });
    });
  }
  return questions;
}

/** Fields of the exam that affect scoring, frozen into the attempt at start. */
function examScoringSnapshot(examId, exam) {
  return {
    id: examId,
    title: exam.title || "Assessment",
    subject: exam.subject || "",
    board: exam.board || "",
    grade: exam.grade || "",
    section: exam.section || "",
    stream: exam.stream || "",
    durationMinutes: durationMinutes(exam),
    totalMarks: Number(exam.totalMarks) || 0,
    passingMarks: Number(exam.passingMarks) || 0,
    passingPercentage: Number(exam.passingPercentage) || 0,
    negativeMarkingEnabled: Boolean(exam.negativeMarkingEnabled),
    negativeMarksPerQuestion: Number(exam.negativeMarksPerQuestion) || 0,
    maxAttempts: exam.maxAttempts === "unlimited" ? "unlimited" : maxAttemptsOf(exam),
    createdBy: exam.createdBy || exam.teacherId || "",
    teacherId: exam.teacherId || exam.createdBy || "",
    schoolId: exam.schoolId || "",
  };
}

function resumePayload(attemptId, attempt, questions, nowMs) {
  return {
    attemptId,
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    startedAt: attempt.startedAt,
    deadlineAt: attempt.deadlineAt,
    serverNow: new Date(nowMs).toISOString(),
    answers: attempt.answers || {},
    markedForReview: attempt.markedForReview || [],
    revisitedQuestions: attempt.revisitedQuestions || [],
    timeSpentPerQuestion: attempt.timeSpentPerQuestion || {},
    questions: questions.map(sanitizeQuestionForStudent),
    resumed: true,
  };
}

async function countLegacyAttempts(uid, examId) {
  const snap = await db()
    .collection("examAttempts")
    .where("studentId", "==", uid)
    .where("examId", "==", examId)
    .get();
  let submitted = 0;
  let highest = 0;
  snap.forEach((d) => {
    const s = d.get("status");
    if (s === "submitted" || s === "processed") submitted++;
    highest = Math.max(highest, Number(d.get("attemptNumber") || 1));
  });
  return { submitted, highest, total: snap.size };
}

/**
 * startExamAttempt({ examId }) -> attempt state + sanitized questions.
 * Resumes the active in-progress attempt when one exists.
 */
async function startExamAttempt(data, caller, nowMs = Date.now()) {
  const examId = String((data && data.examId) || "").trim();
  if (!examId || examId.length > 200 || examId.includes("/")) {
    throw new HttpsError("invalid-argument", "A valid examId is required.");
  }
  if (!STUDENT_EXAM_ROLES.has(caller.role)) {
    throw new HttpsError("permission-denied", "Only students can take exams.");
  }

  const examSnap = await db().collection("exams").doc(examId).get();
  if (!examSnap.exists) throw new HttpsError("not-found", "This exam does not exist.");
  const exam = examSnap.data();

  if (caller.role !== "superadmin") {
    const status = String(exam.status || "published").toLowerCase();
    if (!OPEN_EXAM_STATUSES.has(status)) {
      throw new HttpsError("failed-precondition", "This exam is not open for attempts.");
    }
    const startMs = toMillis(exam.startTime);
    if (Number.isFinite(startMs) && startMs > nowMs) {
      throw new HttpsError("failed-precondition", "This exam has not started yet.");
    }
    const endMs = toMillis(exam.endTime);
    if (Number.isFinite(endMs) && endMs < nowMs) {
      throw new HttpsError("failed-precondition", "This exam window has closed.");
    }
    if (!sameSchool(exam, caller.profile)) {
      throw new HttpsError("permission-denied", "This exam belongs to a different school.");
    }
    const examGrade = normalizeGrade(exam.grade);
    const studentGrade = normalizeGrade(caller.profile && caller.profile.grade);
    if (examGrade && studentGrade && examGrade !== studentGrade) {
      throw new HttpsError("permission-denied", "This exam is assigned to a different class.");
    }
  }

  if (exam.prerequisiteExamId) {
    const prereq = await db()
      .collection("examAttempts")
      .where("studentId", "==", caller.uid)
      .where("examId", "==", String(exam.prerequisiteExamId))
      .where("status", "in", ["submitted", "processed"])
      .limit(1)
      .get();
    if (prereq.empty) {
      throw new HttpsError("failed-precondition", "Complete the prerequisite exam first.");
    }
  }

  const counterRef = db().collection("examAttemptCounters").doc(`${caller.uid}_${examId}`.replace(/[^a-zA-Z0-9_-]/g, ""));
  const counterSnap = await counterRef.get();

  // Resume an active attempt (outside the transaction: read-only fast path).
  if (counterSnap.exists && counterSnap.get("activeAttemptId")) {
    const activeId = counterSnap.get("activeAttemptId");
    const activeSnap = await db().collection("examAttempts").doc(activeId).get();
    if (activeSnap.exists && activeSnap.get("status") === "in_progress") {
      const snapDoc = await activeSnap.ref.collection("private").doc("snapshot").get();
      const questions = snapDoc.exists ? snapDoc.get("questions") || [] : [];
      return resumePayload(activeId, activeSnap.data(), questions, nowMs);
    }
  }

  const legacy = counterSnap.exists ? null : await countLegacyAttempts(caller.uid, examId);
  const updated = examSnap.updateTime ? examSnap.updateTime.toMillis() : 0;
  const questions = await loadExamQuestions(exam, `${examId}@${updated}`);
  if (questions.length === 0) {
    throw new HttpsError("failed-precondition", "This exam has no questions yet.");
  }
  const scoring = examScoringSnapshot(examId, exam);
  const profile = caller.profile || {};

  return db().runTransaction(async (tx) => {
    const counter = await tx.get(counterRef);
    const submittedCount = counter.exists ? Number(counter.get("submittedCount") || 0) : legacy.submitted;
    let nextNumber = counter.exists ? Number(counter.get("lastAttemptNumber") || 0) + 1 : legacy.highest + 1;

    if (counter.exists && counter.get("activeAttemptId")) {
      const active = await tx.get(db().collection("examAttempts").doc(counter.get("activeAttemptId")));
      if (active.exists && active.get("status") === "in_progress") {
        const snapDoc = await tx.get(active.ref.collection("private").doc("snapshot"));
        return resumePayload(active.id, active.data(), snapDoc.exists ? snapDoc.get("questions") || [] : [], nowMs);
      }
    }

    if (caller.role !== "superadmin" && submittedCount >= maxAttemptsOf(exam)) {
      throw new HttpsError("resource-exhausted", "You have used all attempts for this exam.");
    }

    // Skip ids already taken by legacy documents.
    let attemptId = buildAttemptId(caller.uid, examId, nextNumber);
    let attemptRef = db().collection("examAttempts").doc(attemptId);
    for (let guard = 0; guard < 20; guard++) {
      const existing = await tx.get(attemptRef);
      if (!existing.exists) break;
      nextNumber++;
      attemptId = buildAttemptId(caller.uid, examId, nextNumber);
      attemptRef = db().collection("examAttempts").doc(attemptId);
    }

    const startedAt = new Date(nowMs).toISOString();
    const deadlineMs = nowMs + scoring.durationMinutes * 60 * 1000;
    const deadlineAt = new Date(deadlineMs).toISOString();

    const attempt = {
      id: attemptId,
      examId,
      examTitle: scoring.title,
      subject: scoring.subject,
      studentId: caller.uid,
      studentName: profile.name || "Student",
      studentEmail: profile.email || caller.email || "",
      grade: normalizeGrade(profile.grade || exam.grade) || "",
      section: profile.section || "",
      board: profile.board || exam.board || "",
      stream: profile.stream || "",
      schoolId: profile.schoolId || exam.schoolId || "",
      schoolName: profile.schoolName || "",
      teacherId: scoring.teacherId,
      status: "in_progress",
      attemptNumber: nextNumber,
      maxAttempts: scoring.maxAttempts,
      questionIds: questions.map((q) => q.id),
      totalQuestions: questions.length,
      answers: {},
      markedForReview: [],
      revisitedQuestions: [],
      timeSpentPerQuestion: {},
      startedAt,
      deadlineAt,
      deadlineTs: Timestamp.fromMillis(deadlineMs + SUBMIT_GRACE_MS),
      examSettings: scoring,
      createdAt: FieldValue.serverTimestamp(),
      lastSavedAt: FieldValue.serverTimestamp(),
    };

    tx.set(attemptRef, attempt);
    tx.set(attemptRef.collection("private").doc("snapshot"), {
      questions,
      examSettings: scoring,
      frozenAt: startedAt,
    });
    tx.set(
      counterRef,
      {
        studentId: caller.uid,
        examId,
        activeAttemptId: attemptId,
        lastAttemptNumber: nextNumber,
        submittedCount,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return {
      attemptId,
      attemptNumber: nextNumber,
      status: "in_progress",
      startedAt,
      deadlineAt,
      serverNow: startedAt,
      answers: {},
      markedForReview: [],
      revisitedQuestions: [],
      timeSpentPerQuestion: {},
      questions: questions.map(sanitizeQuestionForStudent),
      resumed: false,
    };
  });
}

/** Teachers may end attempts for exams they own or grades they are assigned; admins always. */
function staffCanSupervise(caller, attempt) {
  if (caller.role === "superadmin") return true;
  if (caller.role === "admin") return sameSchool(attempt, caller.profile);
  if (caller.role !== "teacher") return false;
  if (attempt.teacherId && attempt.teacherId === caller.uid) return true;
  if (!sameSchool(attempt, caller.profile)) return false;
  const p = caller.profile || {};
  const grades = [p.grade, ...(Array.isArray(p.classIds) ? p.classIds : []), ...(Array.isArray(p.assignedGrades) ? p.assignedGrades : [])]
    .filter(Boolean)
    .map(String);
  return Boolean(attempt.grade) && grades.includes(String(attempt.grade));
}

/** forceSubmitExamAttempt({ attemptId, reason }) — staff ends an in-progress attempt. */
async function forceSubmitExamAttempt(data, caller, nowMs = Date.now()) {
  return submitExamAttempt(data, caller, nowMs, { staffForce: true });
}

function leaderboardUpdate(prev, report, profile) {
  const p = prev || {};
  const totalAssessments = Number(p.totalAssessments || 0) + 1;
  const sumPercentage = Number(p.sumPercentage || 0) + report.percentage;
  const correct = Number(p.totalCorrect || 0) + report.correctAnswers;
  const attempted = Number(p.totalAttempted || 0) + report.correctAnswers + report.incorrectAnswers;
  return {
    id: report.studentId,
    studentId: report.studentId,
    studentName: profile.name || report.studentName || "Student",
    avatarUrl: profile.avatarUrl || profile.photoURL || "",
    grade: report.grade || "",
    section: report.section || "",
    schoolId: report.schoolId || profile.schoolId || "",
    schoolName: report.schoolName || "",
    totalAssessments,
    sumPercentage,
    avgPercentage: Math.round(sumPercentage / totalAssessments),
    bestPercentage: Math.max(Number(p.bestPercentage || 0), report.percentage),
    totalCorrect: correct,
    totalAttempted: attempted,
    accuracy: attempted > 0 ? Math.round((correct / attempted) * 100) : 0,
    totalMarksObtained: Math.round((Number(p.totalMarksObtained || 0) + report.obtainedMarks) * 100) / 100,
    totalMarksPossible: Math.round((Number(p.totalMarksPossible || 0) + report.totalMarks) * 100) / 100,
    totalTimeSeconds: Number(p.totalTimeSeconds || 0) + (Number(report.timeSpentSeconds) || 0),
    // Same formula the mobile leaderboard used: best percentage x10 + 50 per assessment.
    xpPoints: Math.max(Number(p.bestPercentage || 0), report.percentage) * 10 + totalAssessments * 50,
    latestExamTitle: report.examTitle,
    subject: report.subject || "",
    lastActiveDate: report.submittedAt,
    updatedAt: FieldValue.serverTimestamp(),
  };
}

/**
 * submitExamAttempt({ attemptId, answers, markedForReview, revisitedQuestions,
 *                     timeSpentPerQuestion, disqualified, disqualificationReason })
 */
async function submitExamAttempt(data, caller, nowMs = Date.now(), options = {}) {
  // options.staffForce: a teacher/admin ends a student's attempt; graded on the last autosave.
  const staffForce = Boolean(options.staffForce);
  const attemptId = String((data && data.attemptId) || "").trim();
  if (!attemptId || attemptId.length > 300 || attemptId.includes("/")) {
    throw new HttpsError("invalid-argument", "A valid attemptId is required.");
  }
  const attemptRef = db().collection("examAttempts").doc(attemptId);
  const reportRef = db().collection("reports").doc(attemptId);
  const snapshotRef = attemptRef.collection("private").doc("snapshot");

  return db().runTransaction(async (tx) => {
    const attemptSnap = await tx.get(attemptRef);
    if (!attemptSnap.exists) throw new HttpsError("not-found", "Attempt not found.");
    const attempt = attemptSnap.data();
    if (staffForce) {
      if (!staffCanSupervise(caller, attempt)) {
        throw new HttpsError("permission-denied", "You do not supervise this student's exam.");
      }
    } else if (attempt.studentId !== caller.uid) {
      throw new HttpsError("permission-denied", "This attempt belongs to another user.");
    }
    const studentUid = attempt.studentId;
    if (attempt.status === "submitted" || attempt.status === "processed") {
      return { reportId: attemptId, alreadySubmitted: true };
    }

    const snapDoc = await tx.get(snapshotRef);
    const questions = snapDoc.exists ? snapDoc.get("questions") || [] : [];
    if (questions.length === 0) {
      throw new HttpsError("failed-precondition", "The question snapshot for this attempt is missing.");
    }
    const counterRef = db().collection("examAttemptCounters").doc(`${studentUid}_${attempt.examId}`.replace(/[^a-zA-Z0-9_-]/g, ""));
    const counterSnap = await tx.get(counterRef);
    const leaderboardRef = db().collection("leaderboard").doc(studentUid);
    const leaderboardSnap = await tx.get(leaderboardRef);

    const allowedIds = questions.map((q) => q.id);
    const deadlineMs = toMillis(attempt.deadlineAt);
    const late = Number.isFinite(deadlineMs) && nowMs > deadlineMs + SUBMIT_GRACE_MS;

    // Late submissions are graded on the last autosaved state only.
    const source = late || staffForce ? attempt : data || {};
    const disqualified = !staffForce && Boolean(data && data.disqualified);
    const answers = disqualified ? {} : sanitizeAnswers(source.answers ?? attempt.answers, allowedIds);
    const times = sanitizeTimes(source.timeSpentPerQuestion ?? attempt.timeSpentPerQuestion, allowedIds);
    const marked = sanitizeIdList(source.markedForReview ?? attempt.markedForReview, allowedIds);
    const revisited = sanitizeIdList(source.revisitedQuestions ?? attempt.revisitedQuestions, allowedIds);

    const settings = attempt.examSettings || (snapDoc.get("examSettings") || {});
    const examForScoring = { ...settings, id: attempt.examId };
    const profile = staffForce ? {} : caller.profile || {};
    const userForScoring = {
      uid: studentUid,
      name: attempt.studentName || profile.name || "Student",
      email: attempt.studentEmail || profile.email || "",
      role: "student",
      status: "active",
      grade: attempt.grade || profile.grade || "",
      section: attempt.section || profile.section || "",
      board: attempt.board || profile.board || "",
      stream: attempt.stream || profile.stream || "",
      schoolId: attempt.schoolId || profile.schoolId || "",
      schoolName: attempt.schoolName || profile.schoolName || "",
    };

    const effectiveSubmitMs = Number.isFinite(deadlineMs) ? Math.min(nowMs, deadlineMs) : nowMs;
    const { report } = calculateExamReport(
      examForScoring,
      questions,
      userForScoring,
      answers,
      times,
      Number(attempt.attemptNumber || 1),
      {
        attemptId,
        timing: { startedAt: attempt.startedAt, submittedAt: new Date(effectiveSubmitMs).toISOString() },
        markedForReview: marked,
        revisitedQuestions: revisited,
      }
    );

    if (disqualified) {
      report.disqualified = true;
      report.disqualificationReason = String((data && data.disqualificationReason) || "Proctoring violation").slice(0, 300);
      report.passed = false;
    }
    if (staffForce) {
      report.terminatedBy = caller.uid;
      report.terminationReason = String((data && data.reason) || "Ended by supervising teacher").slice(0, 300);
    }
    report.submittedLate = late;
    report.receivedAt = new Date(nowMs).toISOString();
    report.submittedAt = new Date(effectiveSubmitMs).toISOString();
    report.createdAt = report.submittedAt; // ISO string, matching legacy documents
    report.serverCreatedAt = FieldValue.serverTimestamp();
    report.engineVersion = 2;

    const summary = {
      status: "submitted",
      answers,
      markedForReview: marked,
      revisitedQuestions: revisited,
      timeSpentPerQuestion: times,
      submittedAt: report.submittedAt,
      receivedAt: report.receivedAt,
      submittedLate: late,
      score: report.obtainedMarks,
      obtainedMarks: report.obtainedMarks,
      totalMarks: report.totalMarks,
      percentage: report.percentage,
      passed: report.passed,
      accuracy: report.accuracy,
      totalQuestions: report.totalQuestions,
      correctAnswers: report.correctAnswers,
      incorrectAnswers: report.incorrectAnswers,
      unattempted: report.unattempted,
      timeSpentSeconds: report.timeSpentSeconds,
      totalTimeSpentSeconds: report.timeSpentSeconds,
      disqualified,
      reportId: attemptId,
      updatedAt: FieldValue.serverTimestamp(),
    };

    tx.set(reportRef, stripUndefined(report));
    tx.update(attemptRef, stripUndefined(summary));
    const prevSubmitted = counterSnap.exists ? Number(counterSnap.get("submittedCount") || 0) : 0;
    tx.set(
      counterRef,
      {
        studentId: studentUid,
        examId: attempt.examId,
        activeAttemptId: null,
        submittedCount: prevSubmitted + 1,
        lastAttemptNumber: Math.max(Number(counterSnap.exists ? counterSnap.get("lastAttemptNumber") || 0 : 0), Number(attempt.attemptNumber || 1)),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    tx.set(leaderboardRef, leaderboardUpdate(leaderboardSnap.exists ? leaderboardSnap.data() : null, report, profile));

    return { reportId: attemptId, alreadySubmitted: false, late };
  });
}

module.exports = {
  OPEN_EXAM_STATUSES,
  toMillis,
  SUBMIT_GRACE_MS,
  sanitizeAnswers,
  sanitizeQuestionForStudent,
  startExamAttempt,
  submitExamAttempt,
  forceSubmitExamAttempt,
  staffCanSupervise,
};
