"use strict";

/**
 * importStudents({ schoolId?, rows: [{ name, grade, section?, rollNo?, email?, password? }] })
 *
 * Creates active student accounts in one school. Admins import into their own school; only a
 * superadmin may name another. Existing emails are never touched (no password resets, no moves),
 * so an import can't take over someone else's account. Students without an email get a
 * placeholder address on the reserved .invalid domain and sign in with their Login ID.
 * Generated passwords are returned once, for the admin's login sheet, and stored nowhere.
 */

const crypto = require("crypto");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v1").https;
const { normalizeGrade } = require("../shared/report-engine");
const { getSchool } = require("./schools");

const MAX_ROWS = 200;
const PARALLEL = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function code(n) {
  const bytes = crypto.randomBytes(n);
  let s = "";
  for (let i = 0; i < n; i++) s += ALPHABET[bytes[i] % ALPHABET.length];
  return s;
}

/** Returns a problem string, or null when the row is usable. */
function checkRow(r) {
  if (!r || typeof r !== "object") return "row must be an object";
  const name = String(r.name || "").trim();
  if (!name || name.length > 100) return "name is required (max 100 characters)";
  const grade = normalizeGrade(r.grade);
  if (!/^(6|7|8|9|10|11|12)$/.test(grade)) return "class must be 6 to 12";
  if (r.email && !EMAIL_RE.test(String(r.email).trim())) return "invalid email";
  if (r.password && (String(r.password).length < 6 || String(r.password).length > 64)) return "password must be 6-64 characters";
  if (String(r.section || "").length > 10 || String(r.rollNo || "").length > 20) return "section or roll number too long";
  return null;
}

async function createOne(r, school, caller) {
  const db = admin.firestore();
  const name = String(r.name).trim();
  const grade = normalizeGrade(r.grade);
  const section = String(r.section || "").trim().toUpperCase();
  const rollNo = String(r.rollNo || "").trim();

  let loginId = "";
  for (let i = 0; i < 5 && !loginId; i++) {
    const candidate = `ZP-STU-${code(6)}`;
    if (!(await db.collection("loginIds").doc(candidate).get()).exists) loginId = candidate;
  }
  if (!loginId) throw new Error("could not allocate a Login ID, try again");

  const email = r.email ? String(r.email).trim().toLowerCase() : `${loginId.toLowerCase()}@students.zeeprep.invalid`;
  const password = r.password ? String(r.password) : code(8);
  let user;
  try {
    user = await admin.auth().createUser({ email, password, displayName: name, emailVerified: !r.email });
  } catch (err) {
    if (err.code === "auth/email-already-exists") throw new Error("an account with this email already exists");
    throw err;
  }

  const batch = db.batch();
  batch.set(db.collection("users").doc(user.uid), {
    uid: user.uid,
    email,
    name,
    role: "student",
    status: "active",
    approvalStatus: "approved",
    loginId,
    grade,
    section,
    rollNo,
    classIds: [grade],
    schoolId: school.id,
    schoolName: school.name,
    importedBy: caller.uid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  batch.set(db.collection("loginIds").doc(loginId), { uid: user.uid, email, role: "student" });
  try {
    await batch.commit();
  } catch (err) {
    await admin.auth().deleteUser(user.uid).catch(() => {}); // no half-made account
    throw err;
  }
  return { name, grade, section, rollNo, loginId, email: r.email ? email : "", password };
}

async function importStudents(data, caller) {
  const rows = Array.isArray(data && data.rows) ? data.rows : [];
  if (rows.length === 0 || rows.length > MAX_ROWS) throw new HttpsError("invalid-argument", `Send 1-${MAX_ROWS} students at a time.`);

  const wanted = caller.role === "superadmin" ? String((data && data.schoolId) || caller.profile.schoolId || "") : String(caller.profile.schoolId || "");
  const school = wanted ? await getSchool(wanted) : null;
  if (!school) throw new HttpsError("failed-precondition", "Choose a valid school first.");

  const results = new Array(rows.length);
  let next = 0;
  async function worker() {
    while (next < rows.length) {
      const i = next++;
      const problem = checkRow(rows[i]);
      if (problem) {
        results[i] = { row: i + 1, name: String((rows[i] && rows[i].name) || ""), error: problem };
        continue;
      }
      try {
        results[i] = { row: i + 1, ...(await createOne(rows[i], school, caller)) };
      } catch (err) {
        results[i] = { row: i + 1, name: String(rows[i].name || ""), error: String(err.message || err) };
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker));

  const created = results.filter((r) => !r.error).length;
  await admin.firestore().collection("auditLogs").add({
    action: "STUDENTS_IMPORTED",
    performedBy: caller.uid,
    performedByName: (caller.profile && caller.profile.name) || caller.email || "",
    targetUser: "",
    details: `${created} of ${rows.length} students imported into ${school.name}`,
    schoolId: school.id,
    timestamp: new Date().toISOString(),
  });
  return { schoolId: school.id, schoolName: school.name, created, results };
}

module.exports = { importStudents, checkRow };
