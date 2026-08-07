const { onRequest } = require("firebase-functions/v2/https");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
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

exports.sendEmail = onRequest({ cors: true }, (req, res) => {
  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  const { to, subject, html, text } = req.body || {};

  if (!to || !subject) {
    return res.status(400).json({ error: "Missing required 'to' or 'subject' field" });
  }

  const mailOptions = {
    from: '"ZeePrep LMS Portal" <pa1@skillizee.io>',
    to: Array.isArray(to) ? to.join(",") : to,
    subject: subject,
    text: text || "ZeePrep LMS Assessment Portal Notification",
    html: html || `<p>${text || "ZeePrep LMS Notification"}</p>`,
  };

  transporter.sendMail(mailOptions, (err, info) => {
    if (err) {
      console.error("[CloudFunction] SMTP Send Error:", err);
      return res.status(500).json({ success: false, error: err.message });
    }
    console.log("[CloudFunction] Email sent successfully:", info.messageId);
    return res.status(200).json({ success: true, messageId: info.messageId });
  });
});

exports.onMailCreated = onDocumentCreated("mail/{mailId}", async (event) => {
  const data = event.data ? event.data.data() : null;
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

    console.log(`[CloudFunction] Auto-triggered email sent to ${recipient}`);
  } catch (err) {
    console.error("[CloudFunction] Firestore Mail Trigger Error:", err);
  }
});
