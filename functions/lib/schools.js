"use strict";

// Schools (tenants). Every user, exam, study item, attempt, report and leaderboard row carries a
// schoolId; non-superadmins only ever see records of their own school (firestore.rules agrees).
const admin = require("firebase-admin");

const db = () => admin.firestore();
const DEFAULT_SCHOOL = { id: "zeeprep", name: "ZeePrep" };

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

async function ensureSchool(name) {
  const id = schoolIdFromName(name);
  const ref = db().collection("schools").doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set({ name: String(name || DEFAULT_SCHOOL.name).trim() || DEFAULT_SCHOOL.name, status: "active", createdAt: new Date().toISOString() });
  }
  return id;
}

/**
 * One-off superadmin migration (adminBackfill mode "schools"). Idempotent: records that already
 * have a schoolId keep it. Order matters: users first, then content, then student records.
 *  - users: schoolId from their schoolName (no name -> the default "ZeePrep" school).
 *  - exams / study_resources: the creator's school when the creator is a teacher or admin;
 *    otherwise (superadmin or unknown creator) the school most students of that grade belong to,
 *    so students keep seeing what they see today; otherwise the creator's school or the default.
 *  - examAttempts / reports / leaderboard: the student's school.
 */
async function migrateSchools() {
  const names = { [DEFAULT_SCHOOL.name]: await ensureSchool(DEFAULT_SCHOOL.name) };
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
      id = await ensureSchool(u.schoolName || DEFAULT_SCHOOL.name);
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

module.exports = { DEFAULT_SCHOOL, schoolOf, sameSchool, schoolIdFromName, getSchool, ensureSchool, migrateSchools };
