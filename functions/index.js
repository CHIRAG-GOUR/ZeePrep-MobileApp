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
    "X-Mailer": "ZeePrep LMS Email Dispatcher v2.5",
    "X-Auto-Response-Suppress": "All",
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
    const recipient = Array.isArray(to) ? to.join(",") : String(to).trim();
    console.log(`[CloudFunction:sendEmail] Dispatching email to target recipient: ${recipient}`);

    const mailOptions = {
      from: '"ZeePrep LMS Portal" <pa1@skillizee.io>',
      replyTo: "pa1@skillizee.io",
      to: recipient,
      subject: subject,
      text: text || "ZeePrep LMS Assessment Portal Invitation",
      html: html || `<p>${text || "ZeePrep LMS Notification"}</p>`,
    };

    const info = await transporter.sendMail(mailOptions);

    console.log(`[CloudFunction:sendEmail] Email successfully delivered to ${recipient}. MessageID: ${info.messageId}`);
    return res.status(200).json({ success: true, recipient: recipient, messageId: info.messageId });
  } catch (err) {
    console.error("[CloudFunction:sendEmail] SMTP Error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

exports.onMailCreated = functions.firestore
  .document("mail/{mailId}")
  .onCreate(async (snap) => {
    const data = snap.data();
    if (!data || !data.to) return;

    try {
      const recipient = Array.isArray(data.to) ? data.to.join(",") : String(data.to).trim();
      const subject = data.message?.subject || "ZeePrep LMS Notification";
      const html = data.message?.html || `<p>${data.message?.text || ""}</p>`;
      const text = data.message?.text || "";

      console.log(`[CloudFunction:onMailCreated] Auto-dispatching Firestore email to target recipient: ${recipient}`);

      const info = await transporter.sendMail({
        from: '"ZeePrep LMS Portal" <pa1@skillizee.io>',
        replyTo: "pa1@skillizee.io",
        to: recipient,
        subject: subject,
        text: text,
        html: html,
      });

      console.log(`[CloudFunction:onMailCreated] Auto-triggered email sent to ${recipient}. MessageID: ${info.messageId}`);
    } catch (err) {
      console.error("[CloudFunction:onMailCreated] Firestore Mail Trigger Error:", err);
    }
  });
