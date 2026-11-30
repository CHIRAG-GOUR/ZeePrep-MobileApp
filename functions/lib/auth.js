"use strict";

/**
 * Shared authentication / authorization helpers for ZeePrep Cloud Functions.
 * Every privileged operation must call one of these; never trust client-provided roles.
 */

const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
const { Timestamp } = require("firebase-admin/firestore");

const SUPERADMIN_EMAILS = new Set(["pa1@skillizee.io", "tech@skillizee.io"]);
const STAFF_ROLES = new Set(["teacher", "admin", "superadmin"]);
const ADMIN_ROLES = new Set(["admin", "superadmin"]);

function db() {
  return admin.firestore();
}

/** Loads the caller's profile and derives an effective role. */
async function loadCaller(uid, email) {
  const snap = await db().collection("users").doc(uid).get();
  const profile = snap.exists ? { uid, ...snap.data() } : null;
  let role = profile && typeof profile.role === "string" ? profile.role : null;
  const normalizedEmail = String(email || (profile && profile.email) || "").toLowerCase().trim();
  if (SUPERADMIN_EMAILS.has(normalizedEmail)) role = "superadmin";
  const status = profile ? profile.status || "active" : null;
  return { uid, email: normalizedEmail, role, status, profile };
}

/** For onCall handlers: returns the caller or throws HttpsError. */
async function requireCallableAuth(context, allowedRoles) {
  if (!context.auth || !context.auth.uid) {
    throw new functions.https.HttpsError("unauthenticated", "Sign in to continue.");
  }
  const caller = await loadCaller(context.auth.uid, context.auth.token && context.auth.token.email);
  if (!caller.profile && caller.role !== "superadmin") {
    throw new functions.https.HttpsError("permission-denied", "No ZeePrep profile exists for this account.");
  }
  if (caller.status && caller.status !== "active" && caller.role !== "superadmin") {
    throw new functions.https.HttpsError("permission-denied", "This account is not active.");
  }
  if (allowedRoles && !allowedRoles.has(caller.role)) {
    throw new functions.https.HttpsError("permission-denied", "You do not have permission for this action.");
  }
  return caller;
}

/** For onRequest handlers: verifies `Authorization: Bearer <Firebase ID token>`. */
async function requireHttpAuth(req, res, allowedRoles) {
  const header = String(req.get("Authorization") || "");
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: "Missing Authorization bearer token" });
    return null;
  }
  let decoded;
  try {
    decoded = await admin.auth().verifyIdToken(match[1]);
  } catch (err) {
    res.status(401).json({ error: "Invalid or expired token" });
    return null;
  }
  const caller = await loadCaller(decoded.uid, decoded.email);
  if (caller.status && caller.status !== "active" && caller.role !== "superadmin") {
    res.status(403).json({ error: "Account is not active" });
    return null;
  }
  if (allowedRoles && !allowedRoles.has(caller.role)) {
    res.status(403).json({ error: "Forbidden" });
    return null;
  }
  return caller;
}

const ALLOWED_ORIGINS = [
  /^https:\/\/zeeprep01\.web\.app$/,
  /^https:\/\/zeeprep01\.firebaseapp\.com$/,
  /^https:\/\/zeeprep-app\.web\.app$/,
  /^https:\/\/([a-z0-9-]+\.)?zeeprep\.[a-z.]+$/,
  /^https:\/\/([a-z0-9-]+\.)?skillizee\.io$/,
  /^http:\/\/localhost(:\d+)?$/,
];

/** CORS for browser callers. Native apps send no Origin header and are unaffected. */
function applyCors(req, res) {
  const origin = String(req.get("Origin") || "");
  if (origin && ALLOWED_ORIGINS.some((re) => re.test(origin))) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
  }
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return true;
  }
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return true;
  }
  return false;
}

/**
 * Fixed-window rate limiter backed by Firestore (collection: rateLimits, server-only).
 * Returns true when the call is allowed.
 */
async function consumeRateLimit(key, maxPerWindow, windowSeconds, shards = 1) {
  const windowId = Math.floor(Date.now() / 1000 / windowSeconds);
  // Sharding spreads a busy key (e.g. one school's shared IP) over several documents, so the
  // counter never becomes a hot document; each shard enforces its share of the limit.
  const shard = shards > 1 ? `_s${Math.floor(Math.random() * shards)}` : "";
  maxPerWindow = shards > 1 ? Math.ceil(maxPerWindow / shards) : maxPerWindow;
  const ref = db().collection("rateLimits").doc(`${key}${shard}_${windowId}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 400));
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const count = snap.exists ? Number(snap.get("count") || 0) : 0;
    if (count >= maxPerWindow) return false;
    tx.set(
      ref,
      {
        count: count + 1,
        expiresAt: Timestamp.fromMillis((windowId + 2) * windowSeconds * 1000),
      },
      { merge: true }
    );
    return true;
  });
}

module.exports = {
  ADMIN_ROLES,
  STAFF_ROLES,
  SUPERADMIN_EMAILS,
  applyCors,
  consumeRateLimit,
  loadCaller,
  requireCallableAuth,
  requireHttpAuth,
};
