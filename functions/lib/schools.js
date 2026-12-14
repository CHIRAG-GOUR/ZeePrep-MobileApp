"use strict";

// Schools (tenants). Every user, exam, study item, attempt, report and leaderboard row carries a
// schoolId; non-superadmins only ever see records of their own school (firestore.rules agrees).
const admin = require("firebase-admin");

const db = () => admin.firestore();
// ZeePrep is the board-exam prep portal these schools share; it is not a school itself.
const SCHOOLS = [
  { id: "cambridge-court-world-school", name: "Cambridge Court World School" },
  { id: "cambridge-court-international-school", name: "Cambridge Court International School" },
  { id: "cambridge-court-high-school", name: "Cambridge Court High School" },
];
const DEFAULT_SCHOOL = SCHOOLS[0];

const schoolOf = (x) => String((x && x.schoolId) || "").trim();
/** Strict: a record with no school only matches a user with no school. */
const sameSchool = (a, b) => schoolOf(a) === schoolOf(b);

function schoolIdFromName(name) {
  const slug = String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return slug || DEFAULT_SCHOOL.id;
}

/** Returns { id, name } for a schools/{id} doc, or null when it does not exist. */
async function getSchool(schoolId) {
  const id = String(schoolId || "").trim();
  if (!id || id.includes("/")) return null;
  const snap = await db().collection("schools").doc(id).get();
  return snap.exists ? { id, name: snap.get("name") || id } : null;
}

/** Creates the fixed school list if missing; returns the ids of every school that exists. */
async function ensureSchools() {
  const col = db().collection("schools");
  for (const sc of SCHOOLS) {
    const ref = col.doc(sc.id);
    if (!(await ref.get()).exists) await ref.set({ name: sc.name, status: "active", createdAt: new Date().toISOString() });
  }
  return new Set((await col.select().get()).docs.map((d) => d.id));
}

/**
 * One-off superadmin migration (adminBackfill mode "schools"). Idempotent: records that already
 * have a schoolId keep it. Order matters: users first, then content, then student records.
 *  - users: schoolId from their schoolName when that school exists, otherwise the default school
 *    (schools are never created from free-text names).
 *  - exams / study_resources: the creator's school when the creator is a teacher or admin;
 *    otherwise (superadmin or unknown creator) the school most students of that grade belong to,
 *    so students keep seeing what they see today; otherwise the creator's school or the default.
 *  - examAttempts / reports / leaderboard: the student's school.
 */
async function migrateSchools() {
  const known = await ensureSchools();
  const idForName = (name) => (known.has(schoolIdFromName(name)) ? schoolIdFromName(name) : DEFAULT_SCHOOL.id);
  const names = {};
  const userSchool = {};
  const userRole = {};
  const users = await db().collection("users").get();
  let usersSet = 0;
  for (const d of users.docs) {
    const u = d.data();
    userRole[d.id] = u.role || "student";
    let id = schoolOf(u);
    if (!id) {
      if (u.role === "superadmin" && !u.schoolName) { userSchool[d.id] = ""; continue; }
      id = idForName(u.schoolName);
      await d.ref.update({ schoolId: id });
      usersSet++;
    }
    userSchool[d.id] = id;
    names[u.schoolName || DEFAULT_SCHOOL.name] = id;
  }

  // Majority school of active students per grade.
  const tally = {};
  users.docs.forEach((d) => {
    const u = d.data();
    if ((u.role || "student") !== "student" || !userSchool[d.id]) return;
    const g = String(u.grade || "").trim();
    tally[g] = tally[g] || {};
    tally[g][userSchool[d.id]] = (tally[g][userSchool[d.id]] || 0) + 1;
  });
  const majority = (grade) => {
    const t = tally[String(grade || "").trim()];
    if (!t) return "";
    return Object.entries(t).sort((a, b) => b[1] - a[1])[0][0];
  };
  const contentSchool = (creatorUid, grade) => {
    const role = userRole[creatorUid];
    if ((role === "teacher" || role === "admin") && userSchool[creatorUid]) return userSchool[creatorUid];
    return majority(grade) || userSchool[creatorUid] || DEFAULT_SCHOOL.id;
  };

  const counts = { usersSet };
  const examSchool = {};
  for (const [coll, creatorField] of [["exams", "createdBy"], ["study_resources", "uploadedBy"]]) {
    const snap = await db().collection(coll).get();
    let set = 0;
    for (const d of snap.docs) {
      const r = d.data();
      let id = schoolOf(r);
      if (!id) {
        id = contentSchool(r[creatorField] || r.teacherId || "", r.grade || r.classId);
        await d.ref.update({ schoolId: id });
        set++;
      }
      if (coll === "exams") examSchool[d.id] = id;
    }
    counts[coll] = set;
  }
  for (const coll of ["examAttempts", "reports", "leaderboard"]) {
    const snap = await db().collection(coll).get();
    let set = 0;
    let batch = db().batch();
    let n = 0;
    for (const d of snap.docs) {
      const r = d.data();
      if (schoolOf(r)) continue;
      const owner = r.studentId || r.userId || (coll === "leaderboard" ? d.id : "");
      const id = userSchool[owner] || examSchool[r.examId] || DEFAULT_SCHOOL.id;
      batch.update(d.ref, { schoolId: id });
      set++;
      if (++n === 400) { await batch.commit(); batch = db().batch(); n = 0; }
    }
    if (n) await batch.commit();
    counts[coll] = set;
  }

  return { schools: names, ...counts };
}

/**
 * adminBackfill mode "mergeSchool" { from, to }: moves every record of one school into another
 * (users, content, student records, invitations), then deletes the emptied school.
 */
async function mergeSchool(data) {
  const from = String((data && data.from) || "").trim();
  const target = await getSchool(data && data.to);
  if (!from || from.includes("/") || !target || target.id === from) {
    const { HttpsError } = require("firebase-functions/v1").https;
    throw new HttpsError("invalid-argument", "from must be a school id and to an existing, different school.");
  }
  const counts = {};
  for (const coll of ["users", "exams", "study_resources", "examAttempts", "reports", "leaderboard", "invitations"]) {
    const snap = await db().collection(coll).where("schoolId", "==", from).get();
    const writer = db().bulkWriter();
    const withName = !["exams", "study_resources"].includes(coll);
    snap.docs.forEach((d) => writer.update(d.ref, withName ? { schoolId: target.id, schoolName: target.name } : { schoolId: target.id }));
    await writer.close();
    counts[coll] = snap.size;
  }
  await db().collection("schools").doc(from).delete();
  return { from, to: target.id, ...counts };
}

/** A user moved school: their own records follow them, so the new school's staff see their history. */
async function moveUserRecords(uid, schoolId) {
  const target = await getSchool(schoolId);
  if (!uid || !target) return null;
  const update = { schoolId: target.id, schoolName: target.name };
  const writer = db().bulkWriter();
  let moved = 0;
  for (const coll of ["reports", "examAttempts", "study_time_logs", "doubts", "telemetry"]) {
    for (const field of ["studentId", "userId"]) {
      const snap = await db().collection(coll).where(field, "==", uid).get();
      snap.docs.filter((d) => d.get("schoolId") !== target.id).forEach((d) => { writer.update(d.ref, update); moved++; });
    }
  }
  for (const coll of ["leaderboard", "presence"]) {
    const ref = db().collection(coll).doc(uid);
    if ((await ref.get()).exists) { writer.update(ref, coll === "presence" ? { schoolId: target.id } : update); moved++; }
  }
  await writer.close();
  return moved;
}

module.exports = { SCHOOLS, DEFAULT_SCHOOL, schoolOf, sameSchool, schoolIdFromName, getSchool, ensureSchools, migrateSchools, mergeSchool, moveUserRecords };
