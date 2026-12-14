"use strict";

/**
 * ZeePrep Cloud Functions — the ONE canonical functions codebase for project zeeprep01.
 * Both the mobile app and the website (E:\1. Skillizee\Zee Prep) call these functions.
 * Do not deploy functions from the website repository: a deploy from a second codebase
 * with the same "default" id deletes every function that is not in its source.
 *
 * Configuration comes from environment variables in functions/.env.zeeprep01 (git-ignored,
 * written by scripts/go-live.mjs): SMTP_USER, SMTP_PASSWORD, GEMINI_API_KEY, PROVISION_TOKEN.
 * Gemini Sentinel settings (SENTINEL_GATEWAY_URL, SENTINEL_PROJECT_TOKEN, SENTINEL_APP_NAME) are in
 * functions/.env (git-ignored). GEMINI_API_KEY is only a placeholder: the real key stays in Sentinel.
 */

// Must stay first: routes every Gemini call made by these functions through Gemini Sentinel.
// Skipped while `firebase deploy` loads this file locally to discover functions, so the
// deploying machine doesn't show up in Sentinel as a stray "unknown" app.
if (process.env.FUNCTIONS_CONTROL_API !== "true") require("@skillizee/sentinel/register");

const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const nodemailer = require("nodemailer");

if (!admin.apps.length) {
  admin.initializeApp();
}

const {
  ADMIN_ROLES,
  STAFF_ROLES,
  applyCors,
  consumeRateLimit,
  requireCallableAuth,
  requireHttpAuth,
} = require("./lib/auth");
const { startExamAttempt, submitExamAttempt, forceSubmitExamAttempt } = require("./lib/exam-lifecycle");
const { resolveLoginIdentifier } = require("./lib/login-id");
const { runBackfill } = require("./lib/backfill");
const { activateVerifiedTeacher } = require("./lib/teacher-activation");
const { handleProvision } = require("./lib/provision");
const { setUserRole, acceptInvitation } = require("./lib/rbac");
const { renderTemplate, SITE } = require("./lib/email");
const { cleanJsonText } = require("./lib/json-repair");

const db = admin.firestore();
const REGION = "us-central1";

let cachedTransporter = null;
function getTransporter() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  if (!user || !pass) {
    throw new Error("SMTP_USER / SMTP_PASSWORD are not configured (functions/.env.zeeprep01)");
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass },
      headers: { "X-Auto-Response-Suppress": "All" },
    });
  }
  return { transporter: cachedTransporter, from: `"ZeePrep LMS Portal" <${user}>`, replyTo: user };
}

function normalizeRecipients(to) {
  const list = (Array.isArray(to) ? to : String(to || "").split(","))
    .map((r) => String(r).trim())
    .filter((r) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r));
  return [...new Set(list)];
}

// ═══════════════════════════════════════════════════════════════════════
// 1. sendEmail — admin/superadmin only, ID token required
// ═══════════════════════════════════════════════════════════════════════
exports.sendEmail = functions
  .region(REGION)
  .https.onRequest(async (req, res) => {
    if (applyCors(req, res)) return;
    const caller = await requireHttpAuth(req, res, ADMIN_ROLES);
    if (!caller) return;

    if (!(await consumeRateLimit(`email_${caller.uid}`, 60, 60))) {
      return res.status(429).json({ error: "Too many emails; try again in a minute" });
    }

    const { to, subject, text, html } = req.body || {};
    const recipients = normalizeRecipients(to);
    if (recipients.length === 0 || !subject) {
      return res.status(400).json({ error: "Missing valid 'to' or 'subject'" });
    }
    if (recipients.length > 50) {
      return res.status(400).json({ error: "At most 50 recipients per request" });
    }

    try {
      const { transporter, from, replyTo } = getTransporter();
      // Plain-text messages get the ZeePrep layout; callers may still send their own HTML.
      const rendered = html ? null : renderTemplate("notice", { subject, text });
      const info = await transporter.sendMail({
        from,
        replyTo,
        to: recipients.join(","),
        subject: String(subject).slice(0, 300),
        text: text || (rendered && rendered.text) || "ZeePrep LMS Notification",
        html: html || rendered.html,
      });
      return res.status(200).json({ success: true, messageId: info.messageId });
    } catch (err) {
      console.error("[sendEmail] SMTP error:", err);
      return res.status(500).json({ error: "Failed to send email" });
    }
  });

// ═══════════════════════════════════════════════════════════════════════
// 2. onMailCreated — delivers documents queued in `mail/` (creation is rules-restricted)
// ═══════════════════════════════════════════════════════════════════════
exports.onMailCreated = functions
  .region(REGION)
  .firestore.document("mail/{mailId}")
  .onCreate(async (snap) => {
    const data = snap.data() || {};
    const recipients = normalizeRecipients(data.to);
    if (recipients.length === 0) {
      await snap.ref.update({ delivery: { state: "ERROR", error: "No valid recipients" } });
      return;
    }

    // Idempotency: Firestore triggers are at-least-once.
    const claimed = await db.runTransaction(async (tx) => {
      const fresh = await tx.get(snap.ref);
      if (fresh.get("delivery.state")) return false;
      tx.update(snap.ref, { "delivery.state": "PROCESSING", "delivery.startedAt": FieldValue.serverTimestamp() });
      return true;
    });
    if (!claimed) return;

    try {
      const { transporter, from, replyTo } = getTransporter();
      // Server-side templates ({ template: { name, data } }) keep every email on the same design.
      const msg = data.template
        ? renderTemplate(data.template.name, data.template.data)
        : (data.message && data.message.html)
          ? data.message
          : renderTemplate("notice", data.message || {});
      const info = await transporter.sendMail({
        from,
        replyTo,
        to: recipients.join(","),
        subject: String(msg.subject || "ZeePrep LMS Notification").slice(0, 300),
        text: msg.text || "",
        html: msg.html || undefined,
      });
      await snap.ref.update({
        "delivery.state": "SUCCESS",
        "delivery.messageId": info.messageId,
        "delivery.endedAt": FieldValue.serverTimestamp(),
      });
    } catch (err) {
      console.error("[onMailCreated] SMTP error:", err);
      await snap.ref.update({ "delivery.state": "ERROR", "delivery.error": String(err.message || err).slice(0, 500) });
    }
  });

// ═══════════════════════════════════════════════════════════════════════
// 3. deleteUserAccount — admin/superadmin, or a user deleting their own account
// ═══════════════════════════════════════════════════════════════════════
exports.deleteUserAccount = functions.region(REGION).https.onRequest(async (req, res) => {
  if (applyCors(req, res)) return;
  const caller = await requireHttpAuth(req, res, null);
  if (!caller) return;

  const uid = String((req.body && req.body.uid) || "").trim();
  if (!uid) return res.status(400).json({ error: "Missing required 'uid' field" });

  const isSelf = uid === caller.uid;
  if (!isSelf && !ADMIN_ROLES.has(caller.role)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  try {
    const targetSnap = await db.collection("users").doc(uid).get();
    const target = targetSnap.exists ? targetSnap.data() : {};
    if (!isSelf && target.role === "superadmin" && caller.role !== "superadmin") {
      return res.status(403).json({ error: "Only a superadmin can delete a superadmin" });
    }

    // Student-owned data first (recursiveDelete also removes examAttempts/*/private snapshots),
    // so a failure here leaves the account intact and the request can be retried.
    const owned = ["examAttempts", "reports", "subjectForecasts", "overall_reports", "study_time_logs", "predictions", "notifications"];
    const snaps = await Promise.all(owned.flatMap((c) =>
      ["studentId", "userId"].map((f) => db.collection(c).where(f, "==", uid).get())));
    const refs = new Map();
    snaps.forEach((s) => s.docs.forEach((d) => refs.set(d.ref.path, d.ref)));
    refs.set(`presence/${uid}`, db.collection("presence").doc(uid));
    await Promise.all([...refs.values()].map((ref) => db.recursiveDelete(ref)));

    try {
      await admin.auth().deleteUser(uid);
    } catch (authErr) {
      if (authErr.code !== "auth/user-not-found") throw authErr;
    }

    const batch = db.batch();
    batch.delete(db.collection("users").doc(uid));
    const loginIds = new Set([target.loginId, req.body && req.body.loginId].filter(Boolean).map((v) => String(v).toUpperCase()));
    loginIds.forEach((id) => batch.delete(db.collection("loginIds").doc(id)));
    batch.delete(db.collection("leaderboard").doc(uid));
    batch.set(db.collection("auditLogs").doc(), {
      action: isSelf ? "SELF_ACCOUNT_DELETE" : "PERMANENT_USER_DELETE",
      performedBy: caller.uid,
      performedByName: (caller.profile && caller.profile.name) || caller.email,
      targetUser: uid,
      details: `Deleted auth account, profile and ${refs.size} owned documents for ${target.email || uid}`,
      timestamp: new Date().toISOString(),
    });
    await batch.commit();

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error("[deleteUserAccount] Error:", err);
    return res.status(500).json({ error: "Failed to delete user account" });
  }
});

// ═══════════════════════════════════════════════════════════════════════
// 4. apiGenerateGemini — signed-in users only, per-user rate limit, key from GEMINI_API_KEY env var
// ═══════════════════════════════════════════════════════════════════════
exports.apiGenerateGemini = functions
  .region(REGION)
  .runWith({ timeoutSeconds: 120 })
  .https.onRequest(async (req, res) => {
    if (applyCors(req, res)) return;
    const caller = await requireHttpAuth(req, res, null);
    if (!caller) return;

    if (!(await consumeRateLimit(`ai_${caller.uid}`, 20, 60))) {
      return res.status(429).json({ error: "AI request limit reached; try again in a minute" });
    }

    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch (e) {
        body = {};
      }
    }
    const prompt = body && body.prompt;
    const taskType = body && body.taskType;
    // json: true -> Gemini JSON mode, then LaTeX backslashes repaired server-side, so callers can JSON.parse it.
    const wantJson = !!(body && body.json === true);
    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({ error: "Missing required 'prompt' parameter string" });
    }
    if (prompt.length > 60000) {
      return res.status(413).json({ error: "Prompt too long" });
    }

    const apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey) return res.status(503).json({ error: "AI is not configured" });

    // Answer checking needs careful maths, so it tries the stronger model first.
    const models = taskType === "answer_check" ? ["gemini-2.5-pro", "gemini-2.5-flash"] : ["gemini-2.5-flash", "gemini-2.5-pro"];
    for (const model of models) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              ...(wantJson ? { generationConfig: { responseMimeType: "application/json" } } : {}),
            }),
          }
        );
        if (response.ok) {
          const data = await response.json();
          const outputText = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
            data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
          const resultText = outputText && (wantJson ? cleanJsonText(outputText) : outputText.trim());
          if (resultText) {
            return res.status(200).json({ success: true, taskType: taskType || "general", resultText });
          }
          if (outputText) console.warn(`[apiGenerateGemini] ${model} returned unparseable JSON`);
        } else {
          console.warn(`[apiGenerateGemini] ${model} returned ${response.status}`);
        }
      } catch (err) {
        console.warn(`[apiGenerateGemini] ${model} request failed:`, err);
      }
    }
    return res.status(502).json({ error: "Gemini AI model unavailable" });
  });

// ═══════════════════════════════════════════════════════════════════════
// 5. Exam lifecycle (callable) — server-authoritative attempts and scoring
// ═══════════════════════════════════════════════════════════════════════
exports.startExamAttempt = functions
  .region(REGION)
  .runWith({ memory: "512MB", timeoutSeconds: 60 })
  .https.onCall(async (data, context) => {
    const caller = await requireCallableAuth(context, null);
    return startExamAttempt(data, caller);
  });

exports.submitExamAttempt = functions
  .region(REGION)
  .runWith({ memory: "512MB", timeoutSeconds: 60 })
  .https.onCall(async (data, context) => {
    const caller = await requireCallableAuth(context, null);
    return submitExamAttempt(data, caller);
  });

exports.forceSubmitExamAttempt = functions
  .region(REGION)
  .runWith({ memory: "512MB", timeoutSeconds: 60 })
  .https.onCall(async (data, context) => {
    const caller = await requireCallableAuth(context, STAFF_ROLES);
    return forceSubmitExamAttempt(data, caller);
  });

// 2nd-gen copies of the three exam callables: one instance serves up to 80 students at once, so a
// whole school starting an exam together needs a few dozen instances instead of thousands of cold
// starts. Current clients call these; the 1st-gen functions above stay for older app builds.
const { onCall } = require("firebase-functions/v2/https");
// maxInstances 200 is this region's Cloud Run CPU quota per service (200 x 80 = 16,000 students at once).
const EXAM_V2 = { region: REGION, concurrency: 80, cpu: 1, memory: "1GiB", maxInstances: 200, timeoutSeconds: 60 };

exports.examStart = onCall(EXAM_V2, async (req) => startExamAttempt(req.data, await requireCallableAuth(req, null)));
exports.examSubmit = onCall(EXAM_V2, async (req) => submitExamAttempt(req.data, await requireCallableAuth(req, null)));
exports.examForceSubmit = onCall({ ...EXAM_V2, maxInstances: 20 }, async (req) => forceSubmitExamAttempt(req.data, await requireCallableAuth(req, STAFF_ROLES)));

// A teacher registered and is waiting for approval: email every active superadmin
// (looked up by role, so no addresses are hard-coded).
exports.onTeacherRegistered = functions
  .region(REGION)
  .firestore.document("users/{uid}")
  .onCreate(async (snap) => {
    const u = snap.data() || {};
    if (u.role !== "teacher" || u.status !== "pending" || u.approvalStatus === "pending_verification") return;
    const admins = await db.collection("users").where("role", "==", "superadmin").where("status", "==", "active").get();
    const to = admins.docs.map((d) => d.get("email")).filter(Boolean);
    if (to.length === 0) return;
    await db.collection("mail").add({
      to,
      template: { name: "teacherApprovalRequest", data: { name: u.name || "", email: u.email || "", subject: u.subject || "", grade: u.grade || "" } },
      createdAt: FieldValue.serverTimestamp(),
    });
  });

// A teacher's request was decided (pending -> active / rejected): tell the teacher.
exports.onTeacherStatusChanged = functions
  .region(REGION)
  .firestore.document("users/{uid}")
  .onUpdate(async (change) => {
    const before = change.before.data() || {};
    const after = change.after.data() || {};
    if (after.role !== "teacher" || before.status !== "pending" || !after.email) return;
    const name = after.status === "active" ? "teacherApproved" : after.status === "rejected" ? "teacherRejected" : null;
    if (!name) return;
    await db.collection("mail").add({
      to: [after.email],
      template: { name, data: { name: after.name || "", email: after.email, loginId: after.loginId || "" } },
      createdAt: FieldValue.serverTimestamp(),
    });
  });

// Invitation created (or resent with a new expiry): email the activation link.
exports.onInvitationWritten = functions
  .region(REGION)
  .firestore.document("invitations/{token}")
  .onWrite(async (change, context) => {
    if (!change.after.exists) return;
    const inv = change.after.data() || {};
    const prev = change.before.exists ? change.before.data() || {} : null;
    const isNew = !prev;
    const isResend = prev && String(prev.expiresAt && prev.expiresAt.toMillis ? prev.expiresAt.toMillis() : prev.expiresAt) !==
      String(inv.expiresAt && inv.expiresAt.toMillis ? inv.expiresAt.toMillis() : inv.expiresAt);
    if (!(isNew || isResend) || (inv.status && inv.status !== "pending") || !inv.email) return;
    const issuer = inv.createdBy ? await db.collection("users").doc(String(inv.createdBy)).get() : null;
    const expires = inv.expiresAt && inv.expiresAt.toDate ? inv.expiresAt.toDate() : null;
    await db.collection("mail").add({
      to: [inv.email],
      template: {
        name: "invitation",
        data: {
          name: inv.name || "",
          email: inv.email,
          role: inv.role || "student",
          grade: inv.grade || "",
          schoolName: inv.schoolName || "",
          invitedByName: (issuer && issuer.exists && issuer.get("name")) || "",
          expiresOn: expires ? expires.toDateString() : "",
          url: `${SITE}/invite/${context.params.token}`,
        },
      },
      createdAt: FieldValue.serverTimestamp(),
    });
  });

// Trusted-domain teacher activation after email verification (website sign-up flow).
exports.activateVerifiedTeacher = functions.region(REGION).https.onCall(async (data, context) => {
  return activateVerifiedTeacher(context);
});

// Role-based access control: audited role changes and server-side invitation acceptance.
exports.setUserRole = functions.region(REGION).https.onCall(async (data, context) => {
  const caller = await requireCallableAuth(context, ADMIN_ROLES);
  return setUserRole(data, caller);
});

exports.acceptInvitation = functions.region(REGION).https.onCall(async (data, context) => {
  return acceptInvitation(data, context);
});

// Bulk student import (CSV/Excel on the website): admins into their own school.
exports.importStudents = functions
  .region(REGION)
  .runWith({ memory: "512MB", timeoutSeconds: 300 })
  .https.onCall(async (data, context) => {
    const caller = await requireCallableAuth(context, ADMIN_ROLES);
    return require("./lib/import-students").importStudents(data, caller);
  });

// A user moved school: their reports, attempts and logs move with them.
exports.onUserSchoolChanged = functions
  .region(REGION)
  .runWith({ timeoutSeconds: 300 })
  .firestore.document("users/{uid}")
  .onUpdate(async (change, context) => {
    const before = change.before.get("schoolId") || "";
    const after = change.after.get("schoolId") || "";
    if (!after || before === after) return;
    await require("./lib/schools").moveUserRecords(context.params.uid, after);
  });

// Warm exam servers only around scheduled exam windows (see lib/warmup.js).
exports.examWarmup = require("firebase-functions/v2/scheduler").onSchedule(
  { schedule: "every 5 minutes", region: REGION, timeoutSeconds: 120, maxInstances: 1 },
  async () => { await require("./lib/warmup").warmExamServers(); }
);

// Account provisioning (Admin SDK), guarded by the PROVISION_TOKEN env var.
exports.provisionAccounts = functions
  .region(REGION)
  .runWith({ timeoutSeconds: 120 })
  .https.onRequest(handleProvision);

// Superadmin migrations (see functions/lib/backfill.js and DEPLOYMENT.md).
exports.adminBackfill = functions
  .region(REGION)
  .runWith({ memory: "1GB", timeoutSeconds: 540 })
  .https.onCall(async (data, context) => {
    const caller = await requireCallableAuth(context, null);
    return runBackfill(data, caller);
  });

// ═══════════════════════════════════════════════════════════════════════
// 6. resolveLoginId (callable, unauthenticated) — Login ID -> sign-in email.
//    Replaces public reads of users/loginIds/invitations before sign-in.
// ═══════════════════════════════════════════════════════════════════════
exports.resolveLoginId = functions.region(REGION).https.onCall(async (data, context) => {
  const ip = String((context.rawRequest && (context.rawRequest.ip || context.rawRequest.headers["x-forwarded-for"])) || "unknown")
    .split(",")[0]
    .trim();
  // A whole school can share one public IP, so the per-IP ceiling is generous and sharded;
  // guessing is limited per Login ID instead.
  const loginKey = String((data && data.loginId) || "").trim().toUpperCase().slice(0, 64);
  const [ipOk, idOk] = await Promise.all([
    consumeRateLimit(`login_ip_${ip}`, 3000, 60, 20),
    consumeRateLimit(`login_id_${loginKey}`, 10, 60),
  ]);
  if (!ipOk || !idOk) {
    throw new functions.https.HttpsError("resource-exhausted", "Too many sign-in attempts. Try again in a minute.");
  }
  return resolveLoginIdentifier(data);
});

// ═══════════════════════════════════════════════════════════════════════
// Push notifications (FCM). Tokens: pushTokens/{uid}, written by the app.
// ═══════════════════════════════════════════════════════════════════════
const push = require("./lib/push");

exports.pushOnReportCreated = functions
  .region(REGION)
  .firestore.document("reports/{reportId}")
  .onCreate((snap, ctx) => push.notifyReportReady(ctx.params.reportId, snap.data()));

// Scans every student and sends in batches of 500, so it gets room for tens of thousands.
exports.pushOnExamPublished = functions
  .region(REGION)
  .runWith({ memory: "1GB", timeoutSeconds: 300 })
  .firestore.document("exams/{examId}")
  .onWrite((change, ctx) => {
    const before = change.before.exists ? change.before.data() : null;
    const after = change.after.exists ? change.after.data() : null;
    return push.becameLive(before, after) ? push.notifyExamPublished(ctx.params.examId, after) : null;
  });

exports.pushTokenWritten = functions
  .region(REGION)
  .firestore.document("pushTokens/{uid}")
  .onWrite((change, ctx) => (change.after.exists ? push.dedupeToken(ctx.params.uid, change.after.get("token")) : null));

// ═══════════════════════════════════════════════════════════════════════
// Study material. Students list it only through getMyStudyResources (rules deny direct reads).
// ═══════════════════════════════════════════════════════════════════════
const studyResources = require("./lib/resources");

exports.getMyStudyResources = functions.region(REGION).https.onCall(async (data, context) => {
  const caller = await requireCallableAuth(context, null);
  if (!(await consumeRateLimit(`resources_${caller.uid}`, 60, 60))) {
    throw new functions.https.HttpsError("resource-exhausted", "Too many requests. Try again in a minute.");
  }
  return studyResources.getMyStudyResources(caller);
});

exports.studyResourceWritten = functions
  .region(REGION)
  .runWith({ memory: "1GB", timeoutSeconds: 300 })
  .firestore.document("study_resources/{id}")
  .onWrite(async (change, ctx) => {
    const before = change.before.exists ? change.before.data() : null;
    const after = change.after.exists ? change.after.data() : null;
    // File removed or replaced: delete the old object once nothing else points at it.
    if (before && before.storagePath && before.storagePath !== (after && after.storagePath)) {
      await studyResources.cleanupStoragePath(before.storagePath).catch((e) => console.error("[resources] cleanup", e));
    }
    if (!before && after) await studyResources.notifyNewResource(ctx.params.id, after, push.sendToUsers);
  });
