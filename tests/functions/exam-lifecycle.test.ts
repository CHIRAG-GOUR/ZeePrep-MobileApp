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

  it("keeps students to their own school's exams", async () => {
    await seedExam("e1", { schoolId: "sA" });
    const inSchool = (uid: string, schoolId: string) => { const s = student(uid); return { ...s, profile: { ...s.profile, schoolId } }; };
    await expect(lifecycle.startExamAttempt({ examId: "e1" }, inSchool("s2", "sB"))).rejects.toMatchObject({ code: "permission-denied" });
    await expect(lifecycle.startExamAttempt({ examId: "e1" }, student("s3"))).rejects.toMatchObject({ code: "permission-denied" });
    const { attemptId } = await lifecycle.startExamAttempt({ examId: "e1" }, inSchool("s1", "sA"));
    expect((await db.collection("examAttempts").doc(attemptId).get()).get("schoolId")).toBe("sA");
    await lifecycle.submitExamAttempt({ attemptId, answers: {} }, inSchool("s1", "sA"));
    expect((await db.collection("leaderboard").doc("s1").get()).get("schoolId")).toBe("sA");
    const otherTeacher = { uid: "t2", role: "teacher", status: "active", profile: { role: "teacher", grade: "10", classIds: ["10"], schoolId: "sB" } };
    const { attemptId: a2 } = await lifecycle.startExamAttempt({ examId: "e1" }, inSchool("s4", "sA"));
    await expect(lifecycle.forceSubmitExamAttempt({ attemptId: a2 }, otherTeacher)).rejects.toMatchObject({ code: "permission-denied" });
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

describe("forceSubmitExamAttempt (staff)", () => {
  const teacher = (uid: string, grade: string) => ({
    uid, email: `${uid}@x.test`, role: "teacher", status: "active",
    profile: { uid, role: "teacher", status: "active", grade, classIds: [grade] },
  });

  it("lets the supervising teacher end an attempt, grading the last autosave", async () => {
    await seedExam("e1");
    const { attemptId } = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    await db.collection("examAttempts").doc(attemptId).update({ answers: { e1_q1: "2" } });
    await lifecycle.forceSubmitExamAttempt({ attemptId, reason: "Left the hall" }, teacher("teacher_x", "10"));
    const report = (await db.collection("reports").doc(attemptId).get()).data();
    expect(report.studentId).toBe("s1");
    expect(report.correctAnswers).toBe(1);
    expect(report.terminatedBy).toBe("teacher_x");
    expect(report.terminationReason).toBe("Left the hall");
    const lb = (await db.collection("leaderboard").doc("s1").get()).data();
    expect(lb.totalAssessments).toBe(1);
    expect((await db.collection("leaderboard").doc("teacher_x").get()).exists).toBe(false);
  });

  it("refuses teachers outside the exam's grade and ownership", async () => {
    await seedExam("e1");
    const { attemptId } = await lifecycle.startExamAttempt({ examId: "e1" }, student("s1"));
    await expect(lifecycle.forceSubmitExamAttempt({ attemptId }, teacher("teacher_7", "7"))).rejects.toMatchObject({ code: "permission-denied" });
  });
});

describe("adminBackfill", () => {
  const backfill = require("../../functions/lib/backfill.js");
  const superadmin = { uid: "sa", role: "superadmin", status: "active", profile: {} };

  it("adds grade/teacherId scoping to legacy reports without touching scores", async () => {
    await seedExam("e1");
    await db.collection("users").doc("s9").set({ role: "student", grade: "Grade 10" });
    await db.collection("reports").doc("legacy1").set({ studentId: "s9", examId: "e1", grade: "Grade 10", percentage: 77 });
    let res = await backfill.runBackfill({ mode: "scopes", pageSize: 1 }, superadmin);
    expect(res.scanned).toBe(1);
    expect(res.nextCursor).toBe("legacy1");
    res = await backfill.runBackfill({ mode: "scopes", pageSize: 1, cursor: res.nextCursor }, superadmin);
    expect(res.nextCursor).toBeNull();
    const r = (await db.collection("reports").doc("legacy1").get()).data();
    expect(r.grade).toBe("10");
    expect(r.teacherId).toBe("teacher_1");
    expect(r.percentage).toBe(77);
  });

  it("rebuilds the leaderboard from reports", async () => {
    await db.collection("reports").doc("r1").set({ studentId: "s1", studentName: "A", percentage: 40, correctAnswers: 2, incorrectAnswers: 2, grade: "10" });
    await db.collection("reports").doc("r2").set({ studentId: "s1", studentName: "A", percentage: 80, correctAnswers: 4, incorrectAnswers: 1, grade: "10" });
    const res = await backfill.runBackfill({ mode: "leaderboard" }, superadmin);
    expect(res).toEqual({ reports: 2, students: 1 });
    const lb = (await db.collection("leaderboard").doc("s1").get()).data();
    expect(lb.totalAssessments).toBe(2);
    expect(lb.avgPercentage).toBe(60);
    expect(lb.bestPercentage).toBe(80);
    expect(lb.accuracy).toBe(67);
  });

  it("moves existing data into the three schools without hiding anything students see today", async () => {
    const HIGH = "cambridge-court-high-school";
    const INTL = "cambridge-court-international-school";
    const WORLD = "cambridge-court-world-school";
    await db.collection("users").doc("tA").set({ role: "teacher", grade: "10", schoolName: "Cambridge Court High School" });
    await db.collection("users").doc("s1").set({ role: "student", grade: "10", schoolName: "Cambridge Court High School" });
    await db.collection("users").doc("s2").set({ role: "student", grade: "11", schoolName: "Cambridge Court International School" });
    await db.collection("users").doc("adm").set({ role: "admin" });
    await db.collection("users").doc("odd").set({ role: "student", grade: "9", schoolName: "Some Typo School" });
    await db.collection("users").doc("sa").set({ role: "superadmin" });
    await db.collection("users").doc("kept").set({ role: "student", grade: "11", schoolId: INTL });
    await db.collection("exams").doc("byTeacher").set({ createdBy: "tA", grade: "11" });
    await db.collection("exams").doc("bySuper").set({ createdBy: "sa", grade: "11" });
    await db.collection("study_resources").doc("r1").set({ uploadedBy: "sa", grade: "6" });
    await db.collection("reports").doc("s1_byTeacher").set({ studentId: "s1", examId: "byTeacher" });
    await db.collection("leaderboard").doc("s2").set({ studentId: "s2" });

    await backfill.runBackfill({ mode: "schools" }, superadmin);
    const school = async (c: string, id: string) => (await db.collection(c).doc(id).get()).get("schoolId");
    expect(await school("users", "s1")).toBe(HIGH);
    expect(await school("users", "adm")).toBe(WORLD); // no school name: default school
    expect(await school("users", "odd")).toBe(WORLD); // unknown names never create schools
    expect(await school("users", "sa")).toBeUndefined(); // superadmins see every school
    expect(await school("exams", "byTeacher")).toBe(HIGH); // teacher's school
    expect(await school("exams", "bySuper")).toBe(INTL); // where grade 11 students are
    expect(await school("study_resources", "r1")).toBe(WORLD);
    expect(await school("reports", "s1_byTeacher")).toBe(HIGH);
    expect(await school("leaderboard", "s2")).toBe(INTL);
    expect((await db.collection("schools").get()).docs.map((d: { id: string }) => d.id).sort()).toEqual([HIGH, INTL, WORLD]);
    expect((await backfill.runBackfill({ mode: "schools" }, superadmin)).usersSet).toBe(0); // idempotent

    const merged = await backfill.runBackfill({ mode: "mergeSchool", from: HIGH, to: WORLD }, superadmin);
    expect(merged).toMatchObject({ users: 2, exams: 1, reports: 1 });
    expect(await school("users", "s1")).toBe(WORLD);
    expect((await db.collection("users").doc("s1").get()).get("schoolName")).toBe("Cambridge Court World School");
    expect((await db.collection("schools").doc(HIGH).get()).exists).toBe(false);
    await expect(backfill.runBackfill({ mode: "mergeSchool", from: INTL, to: "nowhere" }, superadmin)).rejects.toMatchObject({ code: "invalid-argument" });
  });

  it("is superadmin-only", async () => {
    await expect(backfill.runBackfill({ mode: "leaderboard" }, { uid: "t", role: "teacher", profile: {} })).rejects.toMatchObject({ code: "permission-denied" });
  });
});

describe("moveUserRecords", () => {
  const { moveUserRecords } = require("../../functions/lib/schools.js");
  it("moves a student's own records to their new school", async () => {
    const HIGH = "cambridge-court-high-school";
    await db.collection("schools").doc(HIGH).set({ name: "Cambridge Court High School" });
    await db.collection("reports").doc("mv_r").set({ studentId: "mv", schoolId: "old" });
    await db.collection("study_time_logs").doc("mv_l").set({ userId: "mv", schoolId: "old" });
    await db.collection("leaderboard").doc("mv").set({ studentId: "mv", schoolId: "old" });
    await db.collection("reports").doc("other_r").set({ studentId: "other", schoolId: "old" });
    expect(await moveUserRecords("mv", HIGH)).toBe(3);
    expect((await db.collection("reports").doc("mv_r").get()).get("schoolName")).toBe("Cambridge Court High School");
    expect((await db.collection("study_time_logs").doc("mv_l").get()).get("schoolId")).toBe(HIGH);
    expect((await db.collection("reports").doc("other_r").get()).get("schoolId")).toBe("old");
    expect(await moveUserRecords("mv", "nowhere")).toBeNull();
  });
});

describe("activateVerifiedTeacher", () => {
  const { activateVerifiedTeacher } = require("../../functions/lib/teacher-activation.js");
  const ctx = (uid: string, email: string, verified: boolean) => ({ auth: { uid, token: { email, email_verified: verified } } });

  it("activates a verified trusted-domain teacher awaiting verification", async () => {
    await db.collection("users").doc("t1").set({ role: "teacher", status: "pending", approvalStatus: "pending_verification" });
    const res = await activateVerifiedTeacher(ctx("t1", "t1@ccischool.org", true));
    expect(res.activated).toBe(true);
    expect((await db.collection("users").doc("t1").get()).get("status")).toBe("active");
  });

  it("refuses unverified emails, untrusted domains and accounts awaiting manual approval", async () => {
    await db.collection("users").doc("t2").set({ role: "teacher", status: "pending", approvalStatus: "pending_verification" });
    await expect(activateVerifiedTeacher(ctx("t2", "t2@ccischool.org", false))).rejects.toMatchObject({ code: "failed-precondition" });
    await expect(activateVerifiedTeacher(ctx("t2", "t2@gmail.com", true))).rejects.toMatchObject({ code: "permission-denied" });
    await db.collection("users").doc("t3").set({ role: "teacher", status: "pending", approvalStatus: "pending" });
    await expect(activateVerifiedTeacher(ctx("t3", "t3@ccischool.org", true))).rejects.toMatchObject({ code: "failed-precondition" });
    await db.collection("users").doc("t4").set({ role: "teacher", status: "rejected", approvalStatus: "pending_verification" });
    await expect(activateVerifiedTeacher(ctx("t4", "t4@ccischool.org", true))).rejects.toMatchObject({ code: "failed-precondition" });
  });
});

describe("consumeRateLimit", () => {
  const { consumeRateLimit } = require("../../functions/lib/auth.js");
  it("enforces a per-key limit", async () => {
    const results = [];
    for (let i = 0; i < 12; i++) results.push(await consumeRateLimit("login_id_ZP-STU-TEST01", 10, 60));
    expect(results.filter(Boolean)).toHaveLength(10);
  });
  it("lets a school's shared IP sign in hundreds of students at once", async () => {
    const results = await Promise.all(Array.from({ length: 300 }, () => consumeRateLimit("login_ip_203.0.113.7", 3000, 60, 20)));
    expect(results.every(Boolean)).toBe(true);
  });
});

describe("provisionAccounts", () => {
  const { handleProvision } = require("../../functions/lib/provision.js");
  const TOKEN = "t".repeat(40);
  function call(body: unknown, auth = `Bearer ${TOKEN}`) {
    process.env.PROVISION_TOKEN = TOKEN;
    return new Promise<{ status: number; json: any }>((resolve) => {
      const res = { statusCode: 200, status(c: number) { this.statusCode = c; return this; }, json(j: any) { resolve({ status: this.statusCode, json: j }); } };
      handleProvision({ method: "POST", body, get: (h: string) => (h === "Authorization" ? auth : "") }, res);
    });
  }
  const acct = { email: "sa.test@zeeprep.test", password: "Str0ng-Pass-123", name: "Super Admin", role: "superadmin", loginId: "ZP-SUP-0001" };

  it("rejects calls without the token", async () => {
    const r = await call({ accounts: [acct] }, "Bearer wrong");
    expect(r.status).toBe(401);
  });

  it("validates accounts", async () => {
    const r = await call({ accounts: [{ ...acct, role: "god" }] });
    expect(r.status).toBe(400);
  });

  it.skipIf(!process.env.FIREBASE_AUTH_EMULATOR_HOST)("creates the auth user, profile role and login id; re-running updates", async () => {
    const r1 = await call({ accounts: [acct] });
    expect(r1.json.results[0].action).toBe("created");
    const uid = r1.json.results[0].uid;
    expect((await db.collection("users").doc(uid).get()).get("role")).toBe("superadmin");
    expect((await db.collection("loginIds").doc("ZP-SUP-0001").get()).get("uid")).toBe(uid);
    const r2 = await call({ accounts: [{ ...acct, password: "An0ther-Pass-456" }] });
    expect(r2.json.results[0]).toMatchObject({ action: "updated", uid });
  });
});

describe("RBAC: setUserRole and acceptInvitation", () => {
  const rbac = require("../../functions/lib/rbac.js");
  const actor = (uid: string, role: string) => ({ uid, role, status: "active", email: `${uid}@x.test`, profile: { uid, role, name: uid } });

  it("encodes who may assign which role", () => {
    expect(rbac.canAssignRole("superadmin", "student", "admin")).toBe(true);
    expect(rbac.canAssignRole("admin", "student", "teacher")).toBe(true);
    expect(rbac.canAssignRole("admin", "teacher", "admin")).toBe(false);
    expect(rbac.canAssignRole("admin", "admin", "student")).toBe(false);
    expect(rbac.canAssignRole("teacher", "student", "teacher")).toBe(false);
    expect(rbac.canAssignRole("superadmin", "student", "owner")).toBe(false);
  });

  it("changes roles with an audit log and approves pending users", async () => {
    await db.collection("users").doc("u1").set({ role: "teacher", status: "pending", email: "u1@x.test", loginId: "ZP-TCH-AAAAAA" });
    const res = await rbac.setUserRole({ uid: "u1", role: "admin" }, actor("sa", "superadmin"));
    expect(res).toMatchObject({ changed: true, previousRole: "teacher" });
    const u = (await db.collection("users").doc("u1").get()).data();
    expect(u.role).toBe("admin");
    expect(u.status).toBe("active");
    expect((await db.collection("loginIds").doc("ZP-TCH-AAAAAA").get()).get("role")).toBe("admin");
    const logs = await db.collection("auditLogs").where("action", "==", "ROLE_CHANGE").get();
    expect(logs.size).toBe(1);
  });

  it("refuses admins promoting to admin, and anyone changing their own role", async () => {
    await db.collection("users").doc("u2").set({ role: "student", status: "active" });
    await expect(rbac.setUserRole({ uid: "u2", role: "admin" }, actor("a1", "admin"))).rejects.toMatchObject({ code: "permission-denied" });
    await expect(rbac.setUserRole({ uid: "sa", role: "student" }, actor("sa", "superadmin"))).rejects.toMatchObject({ code: "failed-precondition" });
    await rbac.setUserRole({ uid: "u2", role: "teacher" }, actor("a1", "admin"));
    expect((await db.collection("users").doc("u2").get()).get("role")).toBe("teacher");
  });

  it("accepts an invitation with exactly the invited role", async () => {
    await db.collection("users").doc("issuer").set({ role: "superadmin", status: "active" });
    await db.collection("invitations").doc("tok1").set({ email: "new@x.test", role: "teacher", grade: "Grade 9", name: "New T", status: "pending", createdBy: "issuer" });
    const ctx = { auth: { uid: "newuid", token: { email: "new@x.test" } } };
    const res = await rbac.acceptInvitation({ token: "tok1" }, ctx);
    expect(res.role).toBe("teacher");
    const u = (await db.collection("users").doc("newuid").get()).data();
    expect(u).toMatchObject({ role: "teacher", status: "active", grade: "9" });
    expect((await db.collection("invitations").doc("tok1").get()).get("status")).toBe("accepted");
    await expect(rbac.acceptInvitation({ token: "tok1" }, { auth: { uid: "other", token: { email: "new@x.test" } } })).rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("rejects invitations for another email or admin roles from non-admin issuers", async () => {
    await db.collection("users").doc("tch").set({ role: "teacher", status: "active" });
    await db.collection("invitations").doc("tok2").set({ email: "a@x.test", role: "admin", status: "pending", createdBy: "tch" });
    await expect(rbac.acceptInvitation({ token: "tok2" }, { auth: { uid: "x", token: { email: "b@x.test" } } })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(rbac.acceptInvitation({ token: "tok2" }, { auth: { uid: "x", token: { email: "a@x.test" } } })).rejects.toMatchObject({ code: "permission-denied" });
  });
});
