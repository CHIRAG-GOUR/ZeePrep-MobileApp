"use strict";

/**
 * Role-based access control: the only ways a user's role is assigned or changed.
 *
 *   setUserRole({ uid, role })     superadmin: any role for anyone but themselves
 *                                  admin: only student <-> teacher, never admins/superadmins
 *   acceptInvitation({ token })    the invited user receives exactly the role an admin invited
 *                                  them with (a superadmin invitation needs a superadmin issuer)
 *
 * Firestore rules forbid clients from writing `role` on an existing profile, so every change
 * goes through here and is written to auditLogs.
 */

const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v1").https;
const { normalizeGrade } = require("../shared/report-engine");
const { sameSchool } = require("./schools");

const ROLES = ["student", "teacher", "admin", "superadmin"];
const LOGIN_PREFIX = { student: "STU", teacher: "TCH", admin: "ADM", superadmin: "SUP" };

function db() {
  return admin.firestore();
}

/** Whether `callerRole` may move a user from `currentRole` to `newRole`. */
function canAssignRole(callerRole, currentRole, newRole) {
  if (!ROLES.includes(newRole)) return false;
  if (callerRole === "superadmin") return true;
  if (callerRole === "admin") {
    const managed = ["student", "teacher"];
    return managed.includes(currentRole || "student") && managed.includes(newRole);
  }
  return false;
}

function audit(tx, caller, action, targetUid, details) {
  tx.set(db().collection("auditLogs").doc(), {
    action,
    performedBy: caller.uid,
    performedByName: (caller.profile && caller.profile.name) || caller.email || "",
    targetUser: targetUid,
    details,
    timestamp: new Date().toISOString(),
  });
}

async function setUserRole(data, caller) {
  const uid = String((data && data.uid) || "").trim();
  const role = String((data && data.role) || "").trim();
  if (!uid || uid.includes("/")) throw new HttpsError("invalid-argument", "A valid uid is required.");
  if (!ROLES.includes(role)) throw new HttpsError("invalid-argument", `Role must be one of: ${ROLES.join(", ")}.`);
  if (uid === caller.uid) throw new HttpsError("failed-precondition", "You cannot change your own role.");

  const ref = db().collection("users").doc(uid);
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "User not found.");
    const current = snap.get("role") || "student";
    if (caller.role !== "superadmin" && !sameSchool(snap.data(), caller.profile)) {
      throw new HttpsError("permission-denied", "This user belongs to a different school.");
    }
    if (!canAssignRole(caller.role, current, role)) {
      throw new HttpsError("permission-denied", `A ${caller.role} cannot change a ${current} to ${role}.`);
    }
    if (current === role) return { uid, role, changed: false };

    const patch = { role, updatedAt: FieldValue.serverTimestamp(), roleChangedBy: caller.uid, roleChangedAt: FieldValue.serverTimestamp() };
    // A promoted student/teacher is approved by the act of promotion.
    if (snap.get("status") === "pending") {
      patch.status = "active";
      patch.approvalStatus = "approved";
    }
    tx.update(ref, patch);
    const loginId = snap.get("loginId");
    if (loginId) tx.set(db().collection("loginIds").doc(String(loginId)), { role }, { merge: true });
    audit(tx, caller, "ROLE_CHANGE", uid, `${snap.get("email") || uid}: ${current} -> ${role}`);
    return { uid, role, changed: true, previousRole: current };
  });
}

function randomLoginId(role) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `ZP-${LOGIN_PREFIX[role] || "USR"}-${code}`;
}

async function acceptInvitation(data, context) {
  if (!context.auth || !context.auth.uid) throw new HttpsError("unauthenticated", "Sign in to continue.");
  const token = String((data && data.token) || "").trim();
  if (!token || token.includes("/")) throw new HttpsError("invalid-argument", "A valid invitation is required.");
  const uid = context.auth.uid;
  const email = String((context.auth.token && context.auth.token.email) || "").toLowerCase().trim();

  const invRef = db().collection("invitations").doc(token);
  const userRef = db().collection("users").doc(uid);

  return db().runTransaction(async (tx) => {
    const inv = await tx.get(invRef);
    if (!inv.exists) throw new HttpsError("not-found", "This invitation does not exist.");
    const i = inv.data();
    if (String(i.email || "").toLowerCase().trim() !== email) {
      throw new HttpsError("permission-denied", "Sign in with the email address this invitation was sent to.");
    }
    if (["accepted", "revoked", "expired"].includes(i.status) && i.acceptedBy !== uid) {
      throw new HttpsError("failed-precondition", "This invitation has already been used or was revoked.");
    }
    const expires = i.expiresAt && (typeof i.expiresAt.toMillis === "function" ? i.expiresAt.toMillis() : Date.parse(i.expiresAt));
    if (Number.isFinite(expires) && expires < Date.now()) {
      throw new HttpsError("failed-precondition", "This invitation has expired. Ask your administrator for a new one.");
    }
    const role = ROLES.includes(i.role) ? i.role : "student";
    const issuer = i.createdBy ? await tx.get(db().collection("users").doc(String(i.createdBy))) : null;
    const issuerRole = issuer && issuer.exists ? issuer.get("role") : null;
    // Only a superadmin may invite into a school other than their own.
    const issuerSchool = (issuer && issuer.exists && issuer.get("schoolId")) || "";
    const schoolId = issuerRole === "superadmin" ? i.schoolId || issuerSchool : issuerSchool;
    if (role === "superadmin" || role === "admin") {
      if (!(issuerRole === "superadmin" || (role === "admin" && issuerRole === "admin"))) {
        throw new HttpsError("permission-denied", "This invitation was not issued by someone allowed to grant that role.");
      }
    }

    const existing = await tx.get(userRef);
    let loginId = existing.exists ? existing.get("loginId") : null;
    if (!loginId) {
      for (let attempt = 0; attempt < 5 && !loginId; attempt++) {
        const candidate = randomLoginId(role);
        const taken = await tx.get(db().collection("loginIds").doc(candidate));
        if (!taken.exists) loginId = candidate;
      }
      if (!loginId) throw new HttpsError("aborted", "Could not allocate a Login ID; try again.");
    }

    const grade = normalizeGrade(i.grade) || "";
    const profile = {
      uid,
      email,
      name: i.name || (context.auth.token && context.auth.token.name) || "User",
      role,
      status: "active",
      approvalStatus: "approved",
      loginId,
      schoolName: i.schoolName || "",
      schoolId,
      phone: i.phone || "",
      grade,
      section: i.section || "",
      stream: i.stream || "",
      classIds: Array.isArray(i.assignedClasses) && i.assignedClasses.length ? i.assignedClasses.map(String) : grade ? [grade] : [],
      invitedBy: i.createdBy || "",
      createdAt: existing.exists ? existing.get("createdAt") || FieldValue.serverTimestamp() : FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    tx.set(userRef, profile, { merge: true });
    tx.set(db().collection("loginIds").doc(loginId), { uid, email, role });
    tx.update(invRef, { status: "accepted", acceptedBy: uid, acceptedAt: FieldValue.serverTimestamp() });
    audit(tx, { uid, email, profile: { name: profile.name } }, "INVITATION_ACCEPTED", uid, `${email} joined as ${role}`);
    return { role, loginId };
  });
}

module.exports = { ROLES, canAssignRole, setUserRole, acceptInvitation };
