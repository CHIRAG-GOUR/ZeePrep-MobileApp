/// <reference types="node" />
/**
 * Integration tests for the server-authoritative exam lifecycle (functions/lib/exam-lifecycle.js)
 * against the Firestore emulator. Run with: npm run test:emulator
 */
import { createRequire } from "node:module";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const admin = require("../../functions/node_modules/firebase-admin");
const PROJECT_ID = process.env.GCLOUD_PROJECT || "demo-zeeprep";
if (!admin.apps.length) admin.initializeApp({ projectId: PROJECT_ID });
const lifecycle = require("../../functions/lib/exam-lifecycle.js");

const db = admin.firestore();

const student = (uid: string, grade = "10") => ({
  uid,
  email: `${uid}@x.test`,
  role: "student",
  status: "active",
  profile: { uid, name: `Student ${uid}`, email: `${uid}@x.test`, grade, section: "A", role: "student", status: "active" },
});

async function clearAll() {
  const res = await fetch(
    `http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: "DELETE" }
  );
  if (!res.ok) throw new Error(`clear failed ${res.status}`);
}

async function seedExam(id: string, overrides: Record<string, unknown> = {}) {
  const questions = [
    { id: `${id}_q1`, text: "1+1", type: "mcq", options: ["1", "2", "3", "4"], correctAnswer: "2", marks: 4, negativeMarks: 1, explanation: "secret" },
    { id: `${id}_q2`, text: "2+2", type: "mcq", options: ["2", "4", "6", "8"], correctAnswer: "4", marks: 4, negativeMarks: 1 },
    { id: `${id}_q3`, text: "Capital", type: "mcq", options: [{ id: "o1", text: "Delhi", isCorrect: true }, { id: "o2", text: "Pune" }], correctAnswer: "o1", marks: 2 },
  ];
  const batch = db.batch();
  questions.forEach((q) => batch.set(db.collection("questions").doc(q.id), q));
  batch.set(db.collection("exams").doc(id), {
    title: `Exam ${id}`,
    subject: "Maths",
    grade: "10",
    status: "published",
    durationMinutes: 30,
    maxAttempts: 1,
    questionIds: questions.map((q) => q.id),
    createdBy: "teacher_1",
    ...overrides,
  });
  await batch.commit();
  return questions;
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Run via `npm run test:emulator`");
});

beforeEach(async () => {
  await clearAll();
});

describe("startExamAttempt", () => {
  it("creates an attempt with a frozen snapshot and hides answer keys", async () => {
    await seedExam("e1");
    const res = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    expect(res.attemptId).toBe("s1_e1");
    expect(res.attemptNumber).toBe(1);
    expect(res.questions).toHaveLength(3);
    for (const q of res.questions) {
      expect(q.correctAnswer).toBeUndefined();
      expect(q.explanation).toBeUndefined();
      for (const o of q.options) if (typeof o === "object") expect(o.isCorrect).toBeUndefined();
    }
    const attempt = await db.collection("examAttempts").doc("s1_e1").get();
    expect(attempt.get("status")).toBe("in_progress");
    expect(Date.parse(attempt.get("deadlineAt")) - Date.parse(attempt.get("startedAt"))).toBe(30 * 60 * 1000);
    const snap = await db.doc("examAttempts/s1_e1/private/snapshot").get();
    expect(snap.get("questions")[0].correctAnswer).toBe("2");
  });

  it("resumes the active attempt instead of creating another", async () => {
    await seedExam("e1");
    const first = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    await db.collection("examAttempts").doc(first.attemptId).update({ answers: { e1_q1: "2" } });
    const second = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    expect(second.attemptId).toBe(first.attemptId);
    expect(second.resumed).toBe(true);
    expect(second.answers).toEqual({ e1_q1: "2" });
    expect(second.startedAt).toBe(first.startedAt); // timer does not reset
  });

  it("rejects draft exams, other grades and unmet prerequisites", async () => {
    await seedExam("draft", { status: "draft" });
    await expect(lifecycle.startExamAttempt({ examId: "draft" }, student("s1"))).rejects.toMatchObject({ code: "failed-precondition" });
    await seedExam("e1");
    await expect(lifecycle.startExamAttempt({ examId: "e1" }, student("s7", "7"))).rejects.toMatchObject({ code: "permission-denied" });
    await seedExam("lvl2", { prerequisiteExamId: "e1" });
    await expect(lifecycle.startExamAttempt({ examId: "lvl2" }, student("s1"))).rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("rejects teachers", async () => {
    await seedExam("e1");
    await expect(
      lifecycle.startExamAttempt({ examId: "e1" }, { ...student("t1"), role: "teacher" })
    ).rejects.toMatchObject({ code: "permission-denied" });
  });
});

describe("submitExamAttempt", () => {
  it("scores on the server and stores report + attempt under the same id", async () => {
    await seedExam("e1", { negativeMarkingEnabled: true });
    const { attemptId } = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    const res = await lifecycle.submitExamAttempt(
      { attemptId, answers: { e1_q1: "2", e1_q2: "6", e1_q3: "Delhi", bogus: "x" }, timeSpentPerQuestion: { e1_q1: 30 } },
      student("s1")
    );
    expect(res).toMatchObject({ reportId: attemptId, alreadySubmitted: false });

    const report = (await db.collection("reports").doc(attemptId).get()).data();
    expect(report.correctAnswers).toBe(2);
    expect(report.incorrectAnswers).toBe(1);
    expect(report.unattempted).toBe(0);
    expect(report.totalMarks).toBe(10);
    expect(report.obtainedMarks).toBe(5); // 4 - 1 + 2
    expect(report.negativeMarksApplied).toBe(1);
    expect(report.teacherId).toBe("teacher_1");
    expect(report.grade).toBe("10");
    expect(report.detailedAnalysis).toHaveLength(3);

    const attempt = (await db.collection("examAttempts").doc(attemptId).get()).data();
    expect(attempt.status).toBe("submitted");
    expect(attempt.answers.bogus).toBeUndefined();
    expect(attempt.percentage).toBe(report.percentage);

    const lb = (await db.collection("leaderboard").doc("s1").get()).data();
    expect(lb.totalAssessments).toBe(1);
    expect(lb.avgPercentage).toBe(report.percentage);
  });

  it("is idempotent under repeated and concurrent submits", async () => {
    await seedExam("e1");
    const { attemptId } = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    const payload = { attemptId, answers: { e1_q1: "2" } };
    const results = await Promise.all(Array.from({ length: 6 }, () => lifecycle.submitExamAttempt(payload, student("s1"))));
    expect(results.filter((r: any) => !r.alreadySubmitted)).toHaveLength(1);
    const again = await lifecycle.submitExamAttempt({ attemptId, answers: { e1_q1: "1", e1_q2: "4" } }, student("s1"));
    expect(again.alreadySubmitted).toBe(true);
    const report = (await db.collection("reports").doc(attemptId).get()).data();
    expect(report.correctAnswers).toBe(1); // second payload ignored
    const lb = (await db.collection("leaderboard").doc("s1").get()).data();
    expect(lb.totalAssessments).toBe(1);
    const reports = await db.collection("reports").where("studentId", "==", "s1").get();
    expect(reports.size).toBe(1);
  });

  it("enforces maxAttempts and numbers new attempts", async () => {
    await seedExam("e1", { maxAttempts: 2 });
    const a1 = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    await lifecycle.submitExamAttempt({ attemptId: a1.attemptId, answers: {} }, student("s1"));
    const a2 = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    expect(a2.attemptId).toBe("s1_e1_att2");
    expect(a2.attemptNumber).toBe(2);
    await lifecycle.submitExamAttempt({ attemptId: a2.attemptId, answers: {} }, student("s1"));
    await expect(lifecycle.startExamAttempt({ examId: "e1" }, student("s1"))).rejects.toMatchObject({ code: "resource-exhausted" });
    // Attempt 1's report was not overwritten.
    expect((await db.collection("reports").doc("s1_e1").get()).exists).toBe(true);
    expect((await db.collection("reports").doc("s1_e1_att2").get()).exists).toBe(true);
  });

  it("counts legacy client-written attempts and never overwrites them", async () => {
    await seedExam("e1", { maxAttempts: 2 });
    await db.collection("examAttempts").doc("s1_e1").set({ studentId: "s1", examId: "e1", status: "submitted", attemptNumber: 1, score: 7 });
    const a = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    expect(a.attemptId).toBe("s1_e1_att2");
    expect((await db.collection("examAttempts").doc("s1_e1").get()).get("score")).toBe(7);
  });

  it("scores against the snapshot even if the exam is edited mid-attempt", async () => {
    await seedExam("e1");
    const { attemptId } = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    await db.collection("questions").doc("e1_q1").update({ correctAnswer: "3", marks: 100 });
    await db.collection("exams").doc("e1").update({ negativeMarkingEnabled: true });
    await lifecycle.submitExamAttempt({ attemptId, answers: { e1_q1: "2", e1_q2: "2" } }, student("s1"));
    const report = (await db.collection("reports").doc(attemptId).get()).data();
    expect(report.correctAnswers).toBe(1);
    expect(report.totalMarks).toBe(10);
    expect(report.negativeMarksApplied).toBe(0);
  });

  it("grades late submissions on the last autosave only", async () => {
    await seedExam("e1");
    const { attemptId, deadlineAt } = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    await db.collection("examAttempts").doc(attemptId).update({ answers: { e1_q1: "2" } });
    const lateMs = Date.parse(deadlineAt) + lifecycle.SUBMIT_GRACE_MS + 1000;
    const res = await lifecycle.submitExamAttempt(
      { attemptId, answers: { e1_q1: "2", e1_q2: "4", e1_q3: "o1" } },
      student("s1"),
      lateMs
    );
    expect(res.late).toBe(true);
    const report = (await db.collection("reports").doc(attemptId).get()).data();
    expect(report.correctAnswers).toBe(1);
    expect(report.timeSpentSeconds).toBe(30 * 60); // capped at the deadline
  });

  it("records disqualification with a zero score", async () => {
    await seedExam("e1");
    const { attemptId } = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    await lifecycle.submitExamAttempt(
      { attemptId, answers: { e1_q1: "2" }, disqualified: true, disqualificationReason: "App switched twice" },
      student("s1")
    );
    const report = (await db.collection("reports").doc(attemptId).get()).data();
    expect(report.disqualified).toBe(true);
    expect(report.obtainedMarks).toBe(0);
    expect(report.passed).toBe(false);
    expect(report.disqualificationReason).toBe("App switched twice");
  });

  it("refuses to submit another student's attempt", async () => {
    await seedExam("e1");
    const { attemptId } = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    await expect(lifecycle.submitExamAttempt({ attemptId, answers: {} }, student("s2"))).rejects.toMatchObject({ code: "permission-denied" });
  });
});
