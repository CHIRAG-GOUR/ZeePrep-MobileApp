"use strict";

/**
 * Creates or updates staff/demo accounts with the Admin SDK: Firebase Auth user (password,
 * verified email), users/{uid} profile with its role, and the loginIds/{ID} mapping.
 * Roles live only in Firestore profiles; nothing is granted because of an email address.
 *
 * Guarded by the PROVISION_TOKEN secret (sent as `Authorization: Bearer <token>`).
 * Rotate the secret after use: firebase functions:secrets:set PROVISION_TOKEN
 */

const { getSchool, schoolIdFromName } = require("./schools");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");

const ROLES = new Set(["superadmin", "admin", "teacher", "student"]);
const LOGIN_ID_RE = /^ZP-(SUP|ADM|TCH|STU)-[A-Z0-9]{4,8}$/;

function validate(a) {
  if (!a || typeof a !== "object") return "account must be an object";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(a.email || ""))) return "invalid email";
  if (typeof a.password !== "string" || a.password.length < 6) return "password must be at least 6 characters"; // Firebase Auth minimum
  if (!ROLES.has(a.role)) return "invalid role";
  if (!LOGIN_ID_RE.test(String(a.loginId || ""))) return "invalid loginId";
  if (!a.name) return "name required";
  return null;
}

async function provisionAccount(a) {
  const db = admin.firestore();
  // Only existing schools: a typo must not create a new, empty school.
  const wanted = a.schoolId || (a.schoolName ? schoolIdFromName(a.schoolName) : "");
  const school = wanted ? await getSchool(wanted) : null;
  if (wanted && !school) throw new Error(`unknown school "${a.schoolId || a.schoolName}"`);
  const schoolId = school ? school.id : "";
  const email = a.email.toLowerCase().trim();
  let user;
  let action;
  try {
    user = await admin.auth().getUserByEmail(email);
    user = await admin.auth().updateUser(user.uid, { password: a.password, emailVerified: true, disabled: false, displayName: a.name });
    action = "updated";
  } catch (err) {
    if (err.code !== "auth/user-not-found") throw err;
    user = await admin.auth().createUser({ email, password: a.password, emailVerified: true, displayName: a.name });
    action = "created";
  }

  const loginId = a.loginId.toUpperCase();
  const profile = {
    uid: user.uid,
    email,
    name: a.name,
    role: a.role,
    status: "active",
    approvalStatus: "approved",
    loginId,
    grade: a.grade || "",
    section: a.section || "",
    board: a.board || "",
    stream: a.stream || "",
    subject: a.subject || "",
    schoolName: school ? school.name : "",
    schoolId,
    classIds: a.grade && a.role === "teacher" ? [String(a.grade)] : undefined,
    updatedAt: FieldValue.serverTimestamp(),
    provisionedAt: FieldValue.serverTimestamp(),
  };
  // merge:true must not blank fields the caller didn't send (e.g. a superadmin's existing grade).
  for (const k of Object.keys(profile)) if (profile[k] === "" || profile[k] === undefined) delete profile[k];
  const userRef = db.collection("users").doc(user.uid);
  const oldLoginId = String(((await userRef.get()).get("loginId")) || "").toUpperCase();
  const batch = db.batch();
  if (oldLoginId && oldLoginId !== loginId) batch.delete(db.collection("loginIds").doc(oldLoginId));
  batch.set(userRef, profile, { merge: true });
  batch.set(db.collection("loginIds").doc(loginId), { uid: user.uid, email, role: a.role, updatedAt: FieldValue.serverTimestamp() });
  await batch.commit();
  return { email, uid: user.uid, loginId, role: a.role, action };
}

async function handleProvision(req, res) {
  const expected = process.env.PROVISION_TOKEN || "";
  const header = String(req.get("Authorization") || "");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (expected.length < 32 || header !== `Bearer ${expected}`) return res.status(401).json({ error: "unauthorized" });

  const accounts = Array.isArray(req.body && req.body.accounts) ? req.body.accounts : [];
  if (accounts.length === 0 || accounts.length > 50) return res.status(400).json({ error: "1-50 accounts required" });
  for (const a of accounts) {
    const problem = validate(a);
    if (problem) return res.status(400).json({ error: `${a && a.email}: ${problem}` });
  }
  const results = [];
  for (const a of accounts) {
    try {
      results.push(await provisionAccount(a));
    } catch (err) {
      results.push({ email: a.email, error: String(err.message || err) });
    }
  }
  return res.status(200).json({ results });
}

module.exports = { handleProvision, validate };
