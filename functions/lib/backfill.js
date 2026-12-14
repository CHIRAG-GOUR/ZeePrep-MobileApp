"use strict";

/**
 * One-off migrations run by a superadmin after deploying the new rules:
 *
 *   mode "scopes"      — gives every legacy report/attempt the normalised `grade` and the exam
 *                        owner's `teacherId` that teacher access rules rely on. Paginated:
 *                        call again with the returned `nextCursor` until it is null.
 *   mode "leaderboard" — rebuilds leaderboard/{studentId} from all submitted reports.
 *   mode "studyResources" — copies the legacy `resources` collection into study_resources.
 *   mode "schools" — creates the fixed schools and stamps schoolId on users, content and student records.
 *   mode "mergeSchool" { from, to } — moves one school's records into another and deletes it.
 *
 * Both only add or correct scoping/aggregate fields; scores are never changed.
 */

const admin = require("firebase-admin");
const { FieldValue, FieldPath } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v1").https;
const { normalizeGrade } = require("../shared/report-engine");

function db() {
  return admin.firestore();
}

async function loadMany(collection, ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  const out = new Map();
  for (let i = 0; i < unique.length; i += 300) {
    const refs = unique.slice(i, i + 300).map((id) => db().collection(collection).doc(id));
    const snaps = await db().getAll(...refs);
    snaps.forEach((s) => {
      if (s.exists) out.set(s.id, s.data());
    });
  }
  return out;
}

async function backfillScopes(collection, cursor, pageSize) {
  let q = db().collection(collection).orderBy(FieldPath.documentId()).limit(pageSize);
  if (cursor) q = q.startAfter(cursor);
  const snap = await q.select("studentId", "examId", "grade", "teacherId").get();
  const docs = snap.docs;
  const exams = await loadMany("exams", docs.map((d) => d.get("examId")));
  const users = await loadMany("users", docs.map((d) => d.get("studentId")));

  let updated = 0;
  const writer = db().bulkWriter();
  for (const d of docs) {
    const exam = exams.get(d.get("examId")) || {};
    const student = users.get(d.get("studentId")) || {};
    const patch = {};
    const grade = normalizeGrade(d.get("grade") || student.grade || exam.grade);
    if (grade && grade !== d.get("grade")) patch.grade = grade;
    const teacherId = exam.teacherId || exam.createdBy;
    if (!d.get("teacherId") && teacherId) patch.teacherId = teacherId;
    if (Object.keys(patch).length > 0) {
      writer.update(d.ref, patch);
      updated++;
    }
  }
  await writer.close();
  return {
    scanned: docs.length,
    updated,
    nextCursor: docs.length === pageSize ? docs[docs.length - 1].id : null,
  };
}

async function rebuildLeaderboard() {
  const snap = await db()
    .collection("reports")
    .select("studentId", "studentName", "grade", "section", "schoolId", "schoolName", "percentage", "correctAnswers",
      "incorrectAnswers", "obtainedMarks", "totalMarks", "timeSpentSeconds", "examTitle", "subject", "createdAt", "submittedAt")
    .get();

  const agg = new Map();
  snap.forEach((d) => {
    const r = d.data();
    if (!r.studentId) return;
    const pct = Number(r.percentage) || 0;
    const a = agg.get(r.studentId) || {
      id: r.studentId,
      studentId: r.studentId,
      studentName: r.studentName || "Student",
      grade: normalizeGrade(r.grade) || "",
      section: r.section || "",
      schoolId: r.schoolId || "",
      schoolName: r.schoolName || "",
      totalAssessments: 0,
      sumPercentage: 0,
      bestPercentage: 0,
      totalCorrect: 0,
      totalAttempted: 0,
      totalMarksObtained: 0,
      totalMarksPossible: 0,
      totalTimeSeconds: 0,
      latestAt: "",
      latestExamTitle: "",
      subject: "",
    };
    a.totalAssessments += 1;
    a.sumPercentage += pct;
    a.bestPercentage = Math.max(a.bestPercentage, pct);
    a.totalCorrect += Number(r.correctAnswers) || 0;
    a.totalAttempted += (Number(r.correctAnswers) || 0) + (Number(r.incorrectAnswers) || 0);
    a.totalMarksObtained += Number(r.obtainedMarks) || 0;
    a.totalMarksPossible += Number(r.totalMarks) || 0;
    a.totalTimeSeconds += Number(r.timeSpentSeconds) || 0;
    const at = String(r.submittedAt || r.createdAt || "");
    if (at >= a.latestAt) {
      a.latestAt = at;
      a.latestExamTitle = r.examTitle || "";
      a.subject = r.subject || "";
    }
    agg.set(r.studentId, a);
  });

  const writer = db().bulkWriter();
  agg.forEach((a) => {
    writer.set(db().collection("leaderboard").doc(a.studentId), {
      id: a.studentId,
      studentId: a.studentId,
      studentName: a.studentName,
      grade: a.grade,
      section: a.section,
      schoolId: a.schoolId,
      schoolName: a.schoolName,
      totalAssessments: a.totalAssessments,
      sumPercentage: a.sumPercentage,
      avgPercentage: Math.round(a.sumPercentage / a.totalAssessments),
      bestPercentage: a.bestPercentage,
      totalCorrect: a.totalCorrect,
      totalAttempted: a.totalAttempted,
      accuracy: a.totalAttempted > 0 ? Math.round((a.totalCorrect / a.totalAttempted) * 100) : 0,
      totalMarksObtained: Math.round(a.totalMarksObtained * 100) / 100,
      totalMarksPossible: Math.round(a.totalMarksPossible * 100) / 100,
      totalTimeSeconds: a.totalTimeSeconds,
      xpPoints: a.bestPercentage * 10 + a.totalAssessments * 50,
      latestExamTitle: a.latestExamTitle,
      subject: a.subject,
      lastActiveDate: a.latestAt,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  await writer.close();
  return { reports: snap.size, students: agg.size };
}

async function runBackfill(data, caller) {
  if (caller.role !== "superadmin") {
    throw new HttpsError("permission-denied", "Only a superadmin can run migrations.");
  }
  const mode = data && data.mode;
  if (mode === "leaderboard") return rebuildLeaderboard();
  if (mode === "studyResources") return require("./resources").migrateLegacyResources();
  if (mode === "schools") return require("./schools").migrateSchools();
  if (mode === "mergeSchool") return require("./schools").mergeSchool(data);
  if (mode === "scopes") {
    const collection = data.collection === "examAttempts" ? "examAttempts" : "reports";
    const pageSize = Math.min(Math.max(Number(data.pageSize) || 400, 1), 1000);
    return backfillScopes(collection, data.cursor ? String(data.cursor) : null, pageSize);
  }
  throw new HttpsError("invalid-argument", 'mode must be "scopes", "leaderboard", "studyResources", "schools" or "mergeSchool"');
}

module.exports = { runBackfill, rebuildLeaderboard, backfillScopes };
