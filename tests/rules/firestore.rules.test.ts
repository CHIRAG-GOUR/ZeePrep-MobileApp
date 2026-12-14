/// <reference types="node" />
/**
 * Firestore security rules tests. Run with the emulator:
 *   npm run test:rules
 */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";

let env: RulesTestEnvironment;

const STUDENT = "stu_a";
const OTHER_STUDENT = "stu_b";
const TEACHER = "tch_10";
const OTHER_TEACHER = "tch_7";
const ADMIN = "adm_1";
const S = "s1"; // every fixture's school
const inS = where("schoolId", "==", S);

beforeAll(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080").split(":");
  env = await initializeTestEnvironment({
    projectId: "demo-zeeprep-rules",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host, port: Number(port) },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users", STUDENT), { schoolId: S, uid: STUDENT, role: "student", status: "active", email: "a@student.test", grade: "10" });
    await setDoc(doc(db, "users", OTHER_STUDENT), { schoolId: S, uid: OTHER_STUDENT, role: "student", status: "active", email: "b@student.test", grade: "7" });
    await setDoc(doc(db, "users", TEACHER), { schoolId: S, uid: TEACHER, role: "teacher", status: "active", email: "t10@school.test", grade: "10", classIds: ["10"] });
    await setDoc(doc(db, "users", OTHER_TEACHER), { schoolId: S, uid: OTHER_TEACHER, role: "teacher", status: "active", email: "t7@school.test", grade: "7" });
    await setDoc(doc(db, "users", "tch_pending"), { schoolId: S, uid: "tch_pending", role: "teacher", status: "pending", email: "p@school.test", grade: "10" });
    await setDoc(doc(db, "users", ADMIN), { schoolId: S, uid: ADMIN, role: "admin", status: "active", email: "admin@school.test" });

    await setDoc(doc(db, "reports", "stu_a_exam1"), { schoolId: S, studentId: STUDENT, examId: "exam1", grade: "10", teacherId: "someone", obtainedMarks: 5, percentage: 50 });
    await setDoc(doc(db, "reports", "stu_b_exam2"), { schoolId: S, studentId: OTHER_STUDENT, examId: "exam2", grade: "7", teacherId: OTHER_TEACHER, obtainedMarks: 9, percentage: 90 });

    await setDoc(doc(db, "examAttempts", "stu_a_exam1"), { schoolId: S,
      studentId: STUDENT, examId: "exam1", grade: "10", status: "in_progress",
      answers: {}, markedForReview: [], timeSpentPerQuestion: {},
      deadlineTs: Timestamp.fromMillis(Date.now() + 60 * 60 * 1000),
    });
    await setDoc(doc(db, "examAttempts", "stu_a_expired"), { schoolId: S,
      studentId: STUDENT, examId: "exam9", grade: "10", status: "in_progress",
      answers: {}, markedForReview: [], timeSpentPerQuestion: {},
      deadlineTs: Timestamp.fromMillis(Date.now() - 1000),
    });
    await setDoc(doc(db, "examAttempts", "stu_a_exam1", "private", "snapshot"), { schoolId: S, questions: [{ id: "q1", correctAnswer: "A" }] });
    await setDoc(doc(db, "exams", "exam1"), { schoolId: S, title: "E1", createdBy: TEACHER, status: "published" });
    await setDoc(doc(db, "schools", S), { name: "School One" });
    await setDoc(doc(db, "schools", "s2"), { name: "School Two" });
    await setDoc(doc(db, "loginIds", "ZP-STU-ABC123"), { uid: STUDENT, email: "a@student.test" });
  });
});

const as = (uid: string, email?: string, extra: Record<string, unknown> = {}) =>
  env.authenticatedContext(uid, { email: email ?? `${uid}@x.test`, ...extra }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe("public access is closed", () => {
  it("denies unauthenticated reads of users, reports, attempts, loginIds", async () => {
    await assertFails(getDoc(doc(anon(), "users", STUDENT)));
    await assertFails(getDoc(doc(anon(), "reports", "stu_a_exam1")));
    await assertFails(getDoc(doc(anon(), "examAttempts", "stu_a_exam1")));
    await assertFails(getDoc(doc(anon(), "loginIds", "ZP-STU-ABC123")));
    await assertFails(getDocs(collection(anon(), "users")));
  });

  it("denies unknown collections", async () => {
    await assertFails(setDoc(doc(as(ADMIN), "randomCollection", "x"), { a: 1 }));
  });
});

describe("users", () => {
  it("lets a user read only their own profile", async () => {
    await assertSucceeds(getDoc(doc(as(STUDENT), "users", STUDENT)));
    await assertFails(getDoc(doc(as(STUDENT), "users", OTHER_STUDENT)));
  });

  it("prevents self-promotion and status changes", async () => {
    await assertFails(updateDoc(doc(as(STUDENT), "users", STUDENT), { role: "superadmin" }));
    await assertFails(updateDoc(doc(as("tch_pending"), "users", "tch_pending"), { status: "active" }));
    await assertSucceeds(updateDoc(doc(as(STUDENT), "users", STUDENT), { phone: "123", section: "B" }));
  });

  it("prevents teachers from widening their own scope", async () => {
    await assertFails(updateDoc(doc(as(TEACHER), "users", TEACHER), { classIds: ["7", "10"] }));
  });

  it("allows student self-registration (pending approval) but not as teacher-active or admin", async () => {
    await assertSucceeds(setDoc(doc(as("new_s", "new_s@x.test"), "users", "new_s"), { role: "student", status: "pending", email: "new_s@x.test" }));
    await assertFails(setDoc(doc(as("new_s2", "new_s2@x.test"), "users", "new_s2"), { role: "student", status: "active", email: "new_s2@x.test" }));
    await assertFails(setDoc(doc(as("new_a", "new_a@x.test"), "users", "new_a"), { role: "admin", status: "active", email: "new_a@x.test" }));
    await assertSucceeds(setDoc(doc(as("new_t", "new_t@x.test"), "users", "new_t"), { role: "teacher", status: "pending", email: "new_t@x.test" }));
    await assertFails(setDoc(doc(as("new_t2", "new_t2@x.test"), "users", "new_t2"), { role: "teacher", status: "active", email: "new_t2@x.test" }));
  });

  it("activates trusted-domain teachers only with a verified email", async () => {
    await assertFails(setDoc(doc(as("tt", "tt@skillizee.io"), "users", "tt"), { role: "teacher", status: "active", email: "tt@skillizee.io" }));
    await assertSucceeds(setDoc(doc(as("tv", "tv@skillizee.io", { email_verified: true }), "users", "tv"), { role: "teacher", status: "active", email: "tv@skillizee.io" }));
  });

  it("lets teachers list students but not other staff", async () => {
    await assertSucceeds(getDocs(query(collection(as(TEACHER), "users"), where("role", "==", "student"), inS)));
    await assertFails(getDocs(collection(as(TEACHER), "users")));
    await assertFails(getDocs(query(collection(as(STUDENT), "users"), where("role", "==", "student"))));
  });

  it("lets admins manage students and teachers, but not roles or other admins", async () => {
    await assertSucceeds(updateDoc(doc(as(ADMIN), "users", "tch_pending"), { status: "active" }));
    await assertFails(updateDoc(doc(as(ADMIN), "users", STUDENT), { role: "superadmin" }));
    await assertFails(updateDoc(doc(as(ADMIN), "users", STUDENT), { role: "teacher" })); // only via setUserRole
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "users", "adm_2"), { schoolId: S, uid: "adm_2", role: "admin", status: "active" });
    });
    await assertFails(updateDoc(doc(as(ADMIN), "users", "adm_2"), { status: "disabled" }));
    await assertFails(deleteDoc(doc(as(ADMIN), "users", "adm_2")));
  });
});

describe("reports", () => {
  it("lets students read their own reports only", async () => {
    await assertSucceeds(getDoc(doc(as(STUDENT), "reports", "stu_a_exam1")));
    await assertFails(getDoc(doc(as(STUDENT), "reports", "stu_b_exam2")));
    await assertSucceeds(getDocs(query(collection(as(STUDENT), "reports"), where("studentId", "==", STUDENT))));
    await assertFails(getDocs(collection(as(STUDENT), "reports")));
  });

  it("forbids clients from creating or rescoring reports", async () => {
    await assertFails(setDoc(doc(as(STUDENT), "reports", "forged"), { studentId: STUDENT, percentage: 100 }));
    await assertFails(updateDoc(doc(as(STUDENT), "reports", "stu_a_exam1"), { percentage: 100 }));
    await assertFails(updateDoc(doc(as(TEACHER), "reports", "stu_a_exam1"), { obtainedMarks: 10 }));
  });

  it("scopes teachers by grade or exam ownership", async () => {
    await assertSucceeds(getDoc(doc(as(TEACHER), "reports", "stu_a_exam1"))); // grade 10
    await assertFails(getDoc(doc(as(TEACHER), "reports", "stu_b_exam2"))); // grade 7, other teacher
    await assertSucceeds(getDoc(doc(as(OTHER_TEACHER), "reports", "stu_b_exam2"))); // owns exam
    await assertSucceeds(getDocs(query(collection(as(TEACHER), "reports"), where("grade", "==", "10"), inS)));
    await assertSucceeds(getDocs(query(collection(as(OTHER_TEACHER), "reports"), where("teacherId", "==", OTHER_TEACHER))));
    await assertFails(getDocs(query(collection(as(TEACHER), "reports"), where("grade", "==", "7"), inS)));
    await assertFails(getDoc(doc(as("tch_pending"), "reports", "stu_a_exam1"))); // inactive teacher
  });

  it("lets teachers annotate but students only add study insights", async () => {
    await assertSucceeds(updateDoc(doc(as(TEACHER), "reports", "stu_a_exam1"), { teacherRemarks: "Revise chapter 3" }));
    await assertSucceeds(updateDoc(doc(as(STUDENT), "reports", "stu_a_exam1"), { weakTopics: ["Algebra"] }));
    await assertFails(updateDoc(doc(as(STUDENT), "reports", "stu_a_exam1"), { teacherRemarks: "self praise" }));
  });

  it("lets admins read everything in their school", async () => {
    await assertSucceeds(getDocs(query(collection(as(ADMIN), "reports"), inS)));
    await assertFails(getDocs(collection(as(ADMIN), "reports")));
  });
});

describe("exam attempts", () => {
  it("forbids clients from creating attempts", async () => {
    await assertFails(setDoc(doc(as(STUDENT), "examAttempts", "x"), { studentId: STUDENT, status: "submitted", score: 100 }));
  });

  it("allows autosave of answers only, before the deadline", async () => {
    const ref = doc(as(STUDENT), "examAttempts", "stu_a_exam1");
    await assertSucceeds(updateDoc(ref, { answers: { q1: "A" }, markedForReview: ["q1"], timeSpentPerQuestion: { q1: 5 }, lastSavedAt: "now" }));
    await assertFails(updateDoc(ref, { status: "submitted" }));
    await assertFails(updateDoc(ref, { answers: { q1: "A" }, score: 100 }));
    await assertFails(updateDoc(doc(as(STUDENT), "examAttempts", "stu_a_expired"), { answers: { q1: "A" } }));
    await assertFails(updateDoc(doc(as(OTHER_STUDENT), "examAttempts", "stu_a_exam1"), { answers: { q1: "B" } }));
  });

  it("hides the answer-key snapshot from students and teachers", async () => {
    await assertFails(getDoc(doc(as(STUDENT), "examAttempts", "stu_a_exam1", "private", "snapshot")));
    await assertFails(getDoc(doc(as(TEACHER), "examAttempts", "stu_a_exam1", "private", "snapshot")));
    await assertSucceeds(getDoc(doc(as(ADMIN), "examAttempts", "stu_a_exam1", "private", "snapshot")));
  });

  it("scopes attempt queries", async () => {
    await assertSucceeds(getDocs(query(collection(as(STUDENT), "examAttempts"), where("studentId", "==", STUDENT))));
    await assertFails(getDocs(collection(as(STUDENT), "examAttempts")));
  });
});

describe("exams and catalogue", () => {
  it("lets students read but not write exams", async () => {
    await assertSucceeds(getDoc(doc(as(STUDENT), "exams", "exam1")));
    await assertFails(setDoc(doc(as(STUDENT), "exams", "mine"), { title: "x", createdBy: STUDENT }));
  });

  it("lets teachers edit only their own exams", async () => {
    await assertSucceeds(updateDoc(doc(as(TEACHER), "exams", "exam1"), { title: "E1 v2" }));
    await assertFails(updateDoc(doc(as(OTHER_TEACHER), "exams", "exam1"), { title: "hijack" }));
    await assertSucceeds(setDoc(doc(as(OTHER_TEACHER), "exams", "e7"), { title: "E7", createdBy: OTHER_TEACHER, schoolId: S }));
    await assertFails(setDoc(doc(as(OTHER_TEACHER), "exams", "e8"), { title: "E8", createdBy: TEACHER, schoolId: S }));
  });
});

describe("leaderboard, counters, mail", () => {
  it("leaderboard is read-only for clients", async () => {
    await assertSucceeds(getDocs(query(collection(as(STUDENT), "leaderboard"), inS)));
    await assertFails(setDoc(doc(as(STUDENT), "leaderboard", STUDENT), { avgPercentage: 100 }));
  });

  it("counters and rate limits are server-only", async () => {
    await assertFails(getDoc(doc(as(ADMIN), "examAttemptCounters", "x")));
    await assertFails(setDoc(doc(as(STUDENT), "rateLimits", "x"), { count: 0 }));
  });

  it("only lets admins queue mail", async () => {
    await assertFails(setDoc(doc(as(STUDENT), "mail", "m2"), { to: ["victim@example.com"], message: { subject: "spam" } }));
    await assertSucceeds(setDoc(doc(as(ADMIN), "mail", "m3"), { to: ["anyone@example.com"], message: { subject: "invite" } }));
  });
});

describe("no email allowlists", () => {
  it("gives no privileges to an account just because of its email", async () => {
    const formerAllowlisted = as("someone", "admin-lookalike@school.test");
    await assertFails(getDocs(collection(formerAllowlisted, "reports")));
    await assertFails(setDoc(doc(formerAllowlisted, "users", "someone"), { role: "superadmin", status: "active", email: "admin-lookalike@school.test" }));
  });

  it("treats a profile with role superadmin as superadmin", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "users", "sa_1"), { schoolId: "s2", uid: "sa_1", role: "superadmin", status: "active", email: "sa@school.test" });
    });
    await assertSucceeds(getDocs(collection(as("sa_1", "sa@school.test"), "reports")));
    await assertSucceeds(updateDoc(doc(as("sa_1", "sa@school.test"), "users", STUDENT), { status: "disabled" }));
    await assertFails(updateDoc(doc(as("sa_1", "sa@school.test"), "users", STUDENT), { role: "admin" })); // only via setUserRole
  });
});

describe("answer keys and presence", () => {
  it("hides the question bank (answer keys) from students", async () => {
    await assertFails(getDoc(doc(as(STUDENT), "questions", "q1")));
    await assertFails(getDocs(collection(as(STUDENT), "questions")));
    await assertSucceeds(getDoc(doc(as(TEACHER), "questions", "q1")));
  });

  it("lets users write only their own presence, admins read it", async () => {
    await assertSucceeds(setDoc(doc(as(STUDENT), "presence", STUDENT), { isOnline: true, schoolId: S }));
    await assertFails(setDoc(doc(as(STUDENT), "presence", STUDENT), { isOnline: true, schoolId: "s2" }));
    await assertFails(setDoc(doc(as(STUDENT), "presence", OTHER_STUDENT), { isOnline: true, schoolId: S }));
    await assertFails(setDoc(doc(as(STUDENT), "presence", STUDENT), { isOnline: true, schoolId: S, role: "admin" }));
    await assertFails(getDoc(doc(as(STUDENT), "presence", STUDENT)));
    await assertSucceeds(getDoc(doc(as(ADMIN), "presence", STUDENT)));
  });
});

describe("crash reports", () => {
  const report = (uid: string, extra: Record<string, unknown> = {}) => ({
    uid, message: "TypeError: x is undefined", stack: "at foo", componentStack: "", fatal: false, route: "(tabs)",
    platform: "android", osVersion: "35", device: "Test Phone", appVersion: "1.1.0", createdAt: serverTimestamp(), ...extra,
  });

  it("lets a signed-in user file their own report only, and only admins read them", async () => {
    await assertSucceeds(setDoc(doc(as(STUDENT), "crashReports", "c1"), report(STUDENT)));
    await assertFails(setDoc(doc(as(STUDENT), "crashReports", "c2"), report(OTHER_STUDENT)));
    await assertFails(setDoc(doc(as(STUDENT), "crashReports", "c3"), report(STUDENT, { role: "admin" })));
    await assertFails(setDoc(doc(as(STUDENT), "crashReports", "c4"), report(STUDENT, { stack: "x".repeat(4001) })));
    await assertFails(getDoc(doc(as(STUDENT), "crashReports", "c1")));
    await assertSucceeds(getDoc(doc(as(ADMIN), "crashReports", "c1")));
    await assertFails(deleteDoc(doc(as(ADMIN), "crashReports", "c1")));
  });
});

describe("push tokens", () => {
  it("lets users set and clear only their own token, and nobody read tokens", async () => {
    await assertSucceeds(setDoc(doc(as(STUDENT), "pushTokens", STUDENT), { token: "abc", platform: "android", updatedAt: serverTimestamp() }));
    await assertFails(setDoc(doc(as(STUDENT), "pushTokens", OTHER_STUDENT), { token: "abc", platform: "android" }));
    await assertFails(setDoc(doc(as(STUDENT), "pushTokens", STUDENT), { token: "abc", role: "admin" }));
    await assertFails(getDoc(doc(as(STUDENT), "pushTokens", STUDENT)));
    await assertFails(getDoc(doc(as(ADMIN), "pushTokens", STUDENT)));
    await assertSucceeds(deleteDoc(doc(as(STUDENT), "pushTokens", STUDENT)));
  });
});

describe("study material", () => {
  const item = (uploadedBy: string) => ({ title: "Notes", grade: "10", section: "All", uploadedBy, url: "https://x/f.pdf", schoolId: S });

  it("is listed for staff only; students go through getMyStudyResources", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "study_resources", "r1"), item(TEACHER));
      await setDoc(doc(ctx.firestore(), "resources", "old1"), { title: "Old", uploadedBy: TEACHER });
    });
    await assertFails(getDocs(collection(as(STUDENT), "study_resources")));
    await assertFails(getDoc(doc(as(STUDENT), "study_resources", "r1")));
    await assertFails(getDoc(doc(as(STUDENT), "resources", "old1")));
    await assertSucceeds(getDocs(query(collection(as(OTHER_TEACHER), "study_resources"), inS)));
    await assertFails(setDoc(doc(as(TEACHER), "resources", "old2"), { title: "x" }));
  });

  it("lets only the uploader or an admin edit or delete", async () => {
    await assertFails(setDoc(doc(as(STUDENT), "study_resources", "s1"), item(STUDENT)));
    await assertFails(setDoc(doc(as(TEACHER), "study_resources", "r2"), item(OTHER_TEACHER)));
    await assertSucceeds(setDoc(doc(as(TEACHER), "study_resources", "r2"), item(TEACHER)));
    await assertFails(updateDoc(doc(as(OTHER_TEACHER), "study_resources", "r2"), { title: "hijack" }));
    await assertFails(deleteDoc(doc(as(OTHER_TEACHER), "study_resources", "r2")));
    await assertFails(updateDoc(doc(as(TEACHER), "study_resources", "r2"), { uploadedBy: OTHER_TEACHER }));
    await assertSucceeds(updateDoc(doc(as(TEACHER), "study_resources", "r2"), { title: "Renamed" }));
    await assertSucceeds(updateDoc(doc(as(ADMIN), "study_resources", "r2"), { status: "archived" }));
    await assertSucceeds(deleteDoc(doc(as(ADMIN), "study_resources", "r2")));
  });
});

describe("schools are separate", () => {
  const S2_STUDENT = "stu_s2";
  const S2_TEACHER = "tch_s2";
  const S2_ADMIN = "adm_s2";
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "users", S2_STUDENT), { schoolId: "s2", uid: S2_STUDENT, role: "student", status: "active", grade: "10" });
      await setDoc(doc(db, "users", S2_TEACHER), { schoolId: "s2", uid: S2_TEACHER, role: "teacher", status: "active", grade: "10", classIds: ["10"] });
      await setDoc(doc(db, "users", S2_ADMIN), { schoolId: "s2", uid: S2_ADMIN, role: "admin", status: "active" });
      await setDoc(doc(db, "reports", "s2_report"), { schoolId: "s2", studentId: S2_STUDENT, examId: "x2", grade: "10" });
      await setDoc(doc(db, "exams", "s2_exam"), { schoolId: "s2", title: "Other school", createdBy: S2_TEACHER, status: "published" });
      await setDoc(doc(db, "leaderboard", S2_STUDENT), { schoolId: "s2", studentId: S2_STUDENT, grade: "10" });
      await setDoc(doc(db, "study_resources", "s2_res"), { schoolId: "s2", title: "Other", uploadedBy: S2_TEACHER, grade: "10" });
    });
  });

  it("hides another school's exams, leaderboard and material", async () => {
    await assertFails(getDoc(doc(as(STUDENT), "exams", "s2_exam")));
    await assertSucceeds(getDoc(doc(as(S2_STUDENT), "exams", "s2_exam")));
    await assertFails(getDocs(query(collection(as(STUDENT), "exams"), where("schoolId", "==", "s2"))));
    await assertFails(getDocs(collection(as(STUDENT), "exams")));
    await assertSucceeds(getDocs(query(collection(as(STUDENT), "exams"), inS)));
    await assertFails(getDocs(query(collection(as(STUDENT), "leaderboard"), where("schoolId", "==", "s2"))));
    await assertFails(getDoc(doc(as(TEACHER), "study_resources", "s2_res")));
    await assertFails(updateDoc(doc(as(ADMIN), "study_resources", "s2_res"), { title: "x" }));
  });

  it("keeps same-grade teachers and admins inside their school", async () => {
    await assertFails(getDoc(doc(as(TEACHER), "reports", "s2_report"))); // same grade 10, other school
    await assertSucceeds(getDoc(doc(as(S2_TEACHER), "reports", "s2_report")));
    await assertFails(getDocs(query(collection(as(TEACHER), "reports"), where("grade", "==", "10"))));
    await assertFails(getDoc(doc(as(ADMIN), "reports", "s2_report")));
    await assertFails(getDoc(doc(as(TEACHER), "users", S2_STUDENT)));
    await assertFails(getDocs(query(collection(as(TEACHER), "users"), where("role", "==", "student"), where("schoolId", "==", "s2"))));
    await assertFails(updateDoc(doc(as(ADMIN), "users", S2_STUDENT), { status: "disabled" }));
    await assertSucceeds(updateDoc(doc(as(S2_ADMIN), "users", S2_STUDENT), { status: "disabled" }));
  });

  it("lets only a superadmin add a school, with just a name", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "users", "sa_3"), { uid: "sa_3", role: "superadmin", status: "active" });
    });
    await assertFails(setDoc(doc(as(ADMIN), "schools", "new-school"), { name: "New School" }));
    await assertFails(setDoc(doc(as("sa_3"), "schools", "bad-school"), { name: "New School", admin: "x" }));
    await assertFails(setDoc(doc(as("sa_3"), "schools", "bad-school"), { name: "NS" }));
    await assertSucceeds(setDoc(doc(as("sa_3"), "schools", "new-school"), { name: "New School", status: "active", createdAt: "2026-12-14" }));
  });

  it("stops anyone but a superadmin moving records between schools", async () => {
    await assertFails(updateDoc(doc(as(STUDENT), "users", STUDENT), { schoolId: "s2" }));
    await assertFails(updateDoc(doc(as(ADMIN), "users", STUDENT), { schoolId: "s2" }));
    await assertFails(setDoc(doc(as(ADMIN), "users", "new_x"), { role: "student", schoolId: "s2" }));
    await assertSucceeds(setDoc(doc(as(ADMIN), "users", "new_y"), { role: "student", schoolId: S }));
    await assertFails(setDoc(doc(as(TEACHER), "exams", "cross"), { title: "x", createdBy: TEACHER, schoolId: "s2" }));
    await assertFails(updateDoc(doc(as(TEACHER), "exams", "exam1"), { schoolId: "s2" }));
    await assertFails(setDoc(doc(as(TEACHER), "study_resources", "cross"), { title: "x", uploadedBy: TEACHER, schoolId: "s2" }));
    await assertFails(setDoc(doc(as(ADMIN), "invitations", "inv1"), { email: "x@y.z", role: "teacher", schoolId: "s2" }));
    await assertSucceeds(setDoc(doc(as(ADMIN), "invitations", "inv2"), { email: "x@y.z", role: "teacher", schoolId: S }));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "users", "sa_2"), { uid: "sa_2", role: "superadmin", status: "active" });
    });
    await assertSucceeds(updateDoc(doc(as("sa_2"), "users", STUDENT), { schoolId: "s2" }));
    await assertSucceeds(getDocs(collection(as("sa_2"), "exams")));
  });

  it("lets self sign-up join only a school that exists", async () => {
    await assertSucceeds(setDoc(doc(as("su1", "su1@x.test"), "users", "su1"), { role: "student", status: "pending", email: "su1@x.test", schoolId: "s2" }));
    await assertFails(setDoc(doc(as("su2", "su2@x.test"), "users", "su2"), { role: "student", status: "pending", email: "su2@x.test", schoolId: "made-up" }));
    await assertSucceeds(getDocs(collection(anon(), "schools")));
    await assertFails(setDoc(doc(as(ADMIN), "schools", "s3"), { name: "Mine" }));
  });
});
