const functions = require("firebase-functions");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: "pa1@skillizee.io",
    pass: "ecbecpdtvytsqsme",
  },
  headers: {
    "X-Mailer": "ZeePrep LMS Email Dispatcher v4.0",
    "X-Auto-Response-Suppress": "All",
  },
});

// ─── Helper: Generate a unique Login ID ───────────────────────────────
function generateLoginId(role) {
  const prefixes = {
    teacher: "TCH",
    admin: "ADM",
    student: "STU",
    superadmin: "SUP",
  };
  const prefix = prefixes[role] || "USR";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let rand = "";
  for (let i = 0; i < 6; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `ZP-${prefix}-${rand}`;
}

// ═══════════════════════════════════════════════════════════════════════
// sendEmail Cloud Function
// ═══════════════════════════════════════════════════════════════════════
exports.sendEmail = functions.https.onRequest(async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(204).send("");

  const { to, subject, text, html } = req.body || {};
  if (!to || !subject) {
    return res.status(400).json({ error: "Missing required 'to' or 'subject' field" });
  }

  const recipient = Array.isArray(to) ? to.join(",") : String(to).trim();

  try {
    const mailOptions = {
      from: '"ZeePrep LMS Portal" <pa1@skillizee.io>',
      replyTo: "pa1@skillizee.io",
      to: recipient,
      subject: subject,
      text: text || "ZeePrep LMS Notification",
      html: html || `<p>${text || "ZeePrep LMS Notification"}</p>`,
    };

    const info = await transporter.sendMail(mailOptions);
    return res.status(200).json({ success: true, messageId: info.messageId });
  } catch (err) {
    console.error("[sendEmail] SMTP Error:", err);
    return res.status(500).json({ error: err.message || "Failed to send email" });
  }
});

// ═══════════════════════════════════════════════════════════════════════
// deleteUserAccount Cloud Function (Purges User from Auth & Firestore)
// ═══════════════════════════════════════════════════════════════════════
exports.deleteUserAccount = functions.https.onRequest(async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") return res.status(204).send("");

  const { uid, loginId } = req.body || {};
  if (!uid) {
    return res.status(400).json({ error: "Missing required 'uid' field" });
  }

  try {
    console.log(`[deleteUserAccount] Deleting user ${uid} from Firebase Auth and Firestore...`);

    // 1. Delete user account & password from Firebase Auth
    try {
      await admin.auth().deleteUser(uid);
      console.log(`[deleteUserAccount] Successfully deleted user ${uid} from Firebase Auth.`);
    } catch (authErr) {
      if (authErr.code === "auth/user-not-found") {
        console.warn(`[deleteUserAccount] User ${uid} was not found in Firebase Auth (already deleted).`);
      } else {
        console.error(`[deleteUserAccount] Auth deletion error for ${uid}:`, authErr);
      }
    }

    // 2. Delete user document from Firestore 'users' collection
    await db.collection("users").doc(uid).delete();

    // 3. Delete loginId document if provided
    if (loginId) {
      await db.collection("loginIds").doc(loginId).delete();
    }

    return res.status(200).json({
      success: true,
      message: `User ${uid} deleted completely from Firebase Auth & Firestore.`,
    });
  } catch (err) {
    console.error("[deleteUserAccount] Fatal Error:", err);
    return res.status(500).json({ error: err.message || "Failed to delete user account" });
  }
});
