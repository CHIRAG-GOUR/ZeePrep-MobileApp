// Concurrency load test for the exam lifecycle (start -> autosave x3 -> submit, plus a
// duplicate submit) against the Firestore emulator. Measures latency percentiles and
// verifies correctness: exactly one report per student, leaderboard counted once.
//
// Run:  npm run test:load            (defaults: 300 students, 3 exams)
//       LOAD_STUDENTS=1000 npm run test:load
//
// The emulator is single-process and has no network latency, so absolute numbers are NOT
// production numbers. What this proves is behaviour under contention: transactions,
// idempotency and counters stay correct when many students submit at the same moment.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const admin = require("../../functions/node_modules/firebase-admin");
const PROJECT_ID = process.env.GCLOUD_PROJECT || "demo-zeeprep";
if (!process.env.FIRESTORE_EMULATOR_HOST) {
  console.error("FIRESTORE_EMULATOR_HOST is not set; run through `npm run test:load`.");
  process.exit(1);
}
admin.initializeApp({ projectId: PROJECT_ID });
const lifecycle = require("../../functions/lib/exam-lifecycle.js");
const db = admin.firestore();

const STUDENTS = Number(process.env.LOAD_STUDENTS || 300);
const EXAMS = Number(process.env.LOAD_EXAMS || 3);
const QUESTIONS = Number(process.env.LOAD_QUESTIONS || 30);

function pct(sorted, p) {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}
function summary(name, samples) {
  const s = [...samples].sort((a, b) => a - b);
  const avg = s.reduce((a, b) => a + b, 0) / Math.max(1, s.length);
  return { op: name, count: s.length, avgMs: Math.round(avg), p50Ms: pct(s, 50), p95Ms: pct(s, 95), p99Ms: pct(s, 99), maxMs: s[s.length - 1] || 0 };
}
async function timed(bucket, fn) {
  const t0 = performance.now();
  try {
    return await fn();
  } finally {
    bucket.push(Math.round(performance.now() - t0));
  }
}

async function seed() {
  const writer = db.bulkWriter();
  for (let e = 0; e < EXAMS; e++) {
    const ids = [];
    for (let q = 0; q < QUESTIONS; q++) {
      const id = `load_e${e}_q${q}`;
      ids.push(id);
      writer.set(db.collection("questions").doc(id), {
        id, text: `Q${q}`, type: "mcq", options: ["A1", "B1", "C1", "D1"], correctAnswer: "B1", marks: 4, negativeMarks: 1,
      });
    }
    writer.set(db.collection("exams").doc(`load_e${e}`), {
      title: `Load exam ${e}`, grade: "10", status: "published", durationMinutes: 60, maxAttempts: 1,
      negativeMarkingEnabled: true, questionIds: ids, createdBy: "load_teacher",
    });
  }
  await writer.close();
}

async function main() {
  console.log(`Seeding ${EXAMS} exams x ${QUESTIONS} questions...`);
  await seed();

  const t = { start: [], autosave: [], submit: [], duplicateSubmit: [] };
  const errors = [];
  const wallStart = performance.now();

  await Promise.all(
    Array.from({ length: STUDENTS }, async (_, i) => {
      const uid = `load_s${i}`;
      const examId = `load_e${i % EXAMS}`;
      const caller = { uid, email: `${uid}@x.test`, role: "student", status: "active", profile: { uid, name: `S${i}`, grade: "10" } };
      try {
        const session = await timed(t.start, () => lifecycle.startExamAttempt({ examId }, caller));
        const answers = {};
        for (let k = 0; k < 3; k++) {
          session.questions.slice(k * 10, k * 10 + 10).forEach((q, j) => {
            answers[q.id] = (i + j) % 3 === 0 ? "A1" : "B1";
          });
          await timed(t.autosave, () => db.collection("examAttempts").doc(session.attemptId).update({ answers: { ...answers } }));
        }
        await timed(t.submit, () => lifecycle.submitExamAttempt({ attemptId: session.attemptId, answers }, caller));
        const dup = await timed(t.duplicateSubmit, () => lifecycle.submitExamAttempt({ attemptId: session.attemptId, answers }, caller));
        if (!dup.alreadySubmitted) errors.push(`${uid}: duplicate submit was not idempotent`);
      } catch (err) {
        errors.push(`${uid}: ${err.code || ""} ${err.message}`);
      }
    })
  );
  const wallMs = Math.round(performance.now() - wallStart);

  // Correctness checks
  const reports = await db.collection("reports").where("teacherId", "==", "load_teacher").count().get();
  const lb = await db.collection("leaderboard").where("totalAssessments", "==", 1).count().get();
  const lbOver = await db.collection("leaderboard").where("totalAssessments", ">", 1).count().get();

  const ops = Object.entries(t).map(([k, v]) => summary(k, v));
  const result = {
    students: STUDENTS,
    exams: EXAMS,
    questionsPerExam: QUESTIONS,
    requests: ops.reduce((a, o) => a + o.count, 0),
    wallClockMs: wallMs,
    throughputPerSec: Math.round((ops.reduce((a, o) => a + o.count, 0) / wallMs) * 1000),
    errors: errors.length,
    errorRatePct: Math.round((errors.length / STUDENTS) * 10000) / 100,
    reportsCreated: reports.data().count,
    leaderboardCountedOnce: lb.data().count,
    leaderboardDoubleCounted: lbOver.data().count,
    ops,
  };
  console.log(JSON.stringify(result, null, 2));
  if (errors.length) console.log("First errors:", errors.slice(0, 5));

  const ok = errors.length === 0 && result.reportsCreated === STUDENTS && result.leaderboardCountedOnce === STUDENTS && result.leaderboardDoubleCounted === 0;
  console.log(ok ? "LOAD TEST PASSED (correctness)" : "LOAD TEST FAILED");
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
