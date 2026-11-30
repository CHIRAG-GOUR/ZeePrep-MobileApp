"use strict";

const admin = require("firebase-admin");
const { HttpsError } = require("firebase-functions/v1").https;

/**
 * Resolves a ZeePrep Login ID (ZP-STU-XXXXXX, initial invitation id, ...) to the email
 * used for Firebase Auth sign-in. Only the email is returned: never uid, role or profile.
 * Unknown ids get the same error shape as any other failure.
 */
async function resolveLoginIdentifier(data) {
  const raw = String((data && data.loginId) || "").trim();
  if (!raw || raw.length > 64 || raw.includes("/") || raw.includes("@")) {
    throw new HttpsError("invalid-argument", "Enter a valid Login ID.");
  }
  const upper = raw.toUpperCase();
  const db = admin.firestore();

  const mapping = await db.collection("loginIds").doc(upper).get();
  if (mapping.exists && mapping.get("email")) {
    return { email: String(mapping.get("email")).toLowerCase().trim() };
  }

  for (const candidate of [...new Set([upper, raw])]) {
    const byUser = await db.collection("users").where("loginId", "==", candidate).limit(1).get();
    if (!byUser.empty && byUser.docs[0].get("email")) {
      return { email: String(byUser.docs[0].get("email")).toLowerCase().trim() };
    }
    const byInvite = await db.collection("invitations").where("initialUserId", "==", candidate).limit(1).get();
    if (!byInvite.empty && byInvite.docs[0].get("email")) {
      return { email: String(byInvite.docs[0].get("email")).toLowerCase().trim() };
    }
  }

  throw new HttpsError("not-found", "Login ID not found. Check the ID or sign in with your email.");
}

module.exports = { resolveLoginIdentifier };
