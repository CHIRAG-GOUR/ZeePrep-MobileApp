"use strict";

const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v1").https;

/** Schools whose staff are activated without manual approval once their email is verified. */
const TRUSTED_TEACHER_DOMAINS = ["cambridgecourtgroup.com", "cambridgecourtgroup.org", "ccischool.org", "skillizee.io"];

function isTrustedEmail(email) {
  const domain = String(email || "").toLowerCase().split("@")[1] || "";
  return TRUSTED_TEACHER_DOMAINS.includes(domain);
}

/**
 * activateVerifiedTeacher() — activates the caller's own pending teacher profile when the
 * caller's Firebase token proves a verified email on a trusted school domain.
 * Everyone else stays pending for superadmin approval.
 */
async function activateVerifiedTeacher(context) {
  if (!context.auth || !context.auth.uid) {
    throw new HttpsError("unauthenticated", "Sign in to continue.");
  }
  const token = context.auth.token || {};
  if (token.email_verified !== true) {
    throw new HttpsError("failed-precondition", "Verify your email address first.");
  }
  if (!isTrustedEmail(token.email)) {
    throw new HttpsError("permission-denied", "This email domain needs superadmin approval.");
  }

  const ref = admin.firestore().collection("users").doc(context.auth.uid);
  return admin.firestore().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "No profile exists for this account.");
    const p = snap.data();
    if (p.role !== "teacher") throw new HttpsError("permission-denied", "Only teacher accounts are activated here.");
    if (p.status === "active") return { activated: false, status: "active" };
    if (p.status !== "pending" || p.approvalStatus !== "pending_verification") {
      // Rejected/disabled accounts, or untrusted requests, are never auto-activated.
      throw new HttpsError("failed-precondition", "This account needs superadmin approval.");
    }
    tx.update(ref, {
      status: "active",
      approvalStatus: "approved",
      emailVerified: true,
      approvedBy: "auto_trusted_domain_verified",
      approvedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { activated: true, status: "active" };
  });
}

module.exports = { activateVerifiedTeacher, isTrustedEmail };
