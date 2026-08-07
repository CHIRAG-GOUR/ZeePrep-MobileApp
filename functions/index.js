const functions = require("firebase-functions");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");

admin.initializeApp();

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: "pa1@skillizee.io",
    pass: "ecbecpdtvytsqsme",
  },
  headers: {
    "X-Mailer": "ZeePrep LMS Email Dispatcher",
    "X-Auto-Response-Suppress": "All",
    "Precedence": "bulk",
  },
});

exports.sendEmail = functions.https.onRequest(async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  const { to, subject, html, text } = req.body || {};

  if (!to || !subject) {
    return res.status(400).json({ error: "Missing required 'to' or 'subject' field" });
  }

  try {
    const recipient = Array.isArray(to) ? to.join(",") : to;
    const info = await transporter.sendMail({
      from: '"ZeePrep LMS Portal" <pa1@skillizee.io>',
      to: recipient,
      subject: subject,
      text: text || "ZeePrep LMS Notification",
      html: html || `<p>${text || "ZeePrep LMS Notification"}</p>`,
    });

    console.log("Email sent successfully:", info.messageId);
    return res.status(200).json({ success: true, messageId: info.messageId });
  } catch (err) {
    console.error("SMTP Error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

exports.onMailCreated = functions.firestore
  .document("mail/{mailId}")
  .onCreate(async (snap, context) => {
    const data = snap.data();
    if (!data || !data.to) return;

    try {
      const recipient = Array.isArray(data.to) ? data.to.join(",") : data.to;
      const subject = data.message?.subject || "ZeePrep LMS Notification";
      const html = data.message?.html || `<p>${data.message?.text || ""}</p>`;
      const text = data.message?.text || "";

      await transporter.sendMail({
        from: '"ZeePrep LMS Portal" <pa1@skillizee.io>',
        to: recipient,
        subject: subject,
        text: text,
        html: html,
      });

      console.log(`Auto-triggered email sent to ${recipient}`);
    } catch (err) {
      console.error("Firestore Mail Trigger Error:", err);
    }
  });
