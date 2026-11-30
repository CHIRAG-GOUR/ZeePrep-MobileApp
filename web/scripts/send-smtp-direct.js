/* eslint-disable @typescript-eslint/no-require-imports */
const nodemailer = require("nodemailer");

async function sendAll10Emails() {
  const targetEmail = "pa1@skillizee.io";
  const smtpUser = "pa1@skillizee.io";
  const smtpPass = "ecbecpdtvytsqsme";

  console.log(`\n======================================================`);
  console.log(`[SMTP Direct Dispatcher] Sending 10 Emails to ${targetEmail}...`);
  console.log(`======================================================\n`);

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
    headers: {
      "X-Mailer": "ZeePrep LMS Email Dispatcher",
      "X-Auto-Response-Suppress": "All",
      "Precedence": "bulk",
    },
  });

  const liveDomain = "https://zeeprep01.web.app";

  const templates = [
    {
      type: "Admin Invitation",
      subject: "You're Invited to Join ZeePrep as an Administrator",
      ctaText: "Join as Administrator",
      ctaUrl: `${liveDomain}/invite/inv_admin_test_123`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear Administrator <strong>Pa1</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">The Super Administrator has appointed you as an <strong>Administrator</strong> for <strong>Cambridge Court Group Of Schools</strong> on the <strong>ZeePrep LMS Platform</strong>.</p>
        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 16px; padding: 20px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0; font-size: 11px; font-weight: 800; color: #4F46E5; text-transform: uppercase;">Your Login Credentials</p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Email ID:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">pa1@skillizee.io</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Temporary Password:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">ZeePrep@2026</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Assigned Role:</strong> <span style="font-weight: 800; color: #4338CA;">ADMINISTRATOR</span></p>
        </div>`,
    },
    {
      type: "Teacher Invitation",
      subject: "You're Invited to Join ZeePrep as a Teacher",
      ctaText: "Join as Teacher",
      ctaUrl: `${liveDomain}/invite/inv_teacher_test_456`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear Faculty Member <strong>Pa1</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">The Super Administrator has created your official <strong>Teacher Account</strong> for <strong>Cambridge Court Group Of Schools</strong> on the <strong>ZeePrep LMS Exam Portal</strong>.</p>
        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 16px; padding: 20px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0; font-size: 11px; font-weight: 800; color: #4F46E5; text-transform: uppercase;">Your Login Credentials</p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Email ID:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">pa1@skillizee.io</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Temporary Password:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">ZeePrep@2026</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Assigned Role:</strong> <span style="font-weight: 800; color: #4338CA;">TEACHER / FACULTY</span></p>
        </div>`,
    },
    {
      type: "Student Enrollment",
      subject: "Welcome to ZeePrep – Your Learning Journey Begins",
      ctaText: "Activate Student Account",
      ctaUrl: `${liveDomain}/invite/inv_student_test_789`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear Student <strong>Pa1</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">You have been officially enrolled as a <strong>Student</strong> at <strong>Cambridge Court Group Of Schools</strong> on the <strong>ZeePrep Exam Portal</strong>.</p>
        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 16px; padding: 20px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0; font-size: 11px; font-weight: 800; color: #4F46E5; text-transform: uppercase;">Your Login Credentials</p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Email ID:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">pa1@skillizee.io</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Temporary Password:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">ZeePrep@2026</code></p>
        </div>`,
    },
    {
      type: "Password Reset",
      subject: "Reset Your ZeePrep Password",
      ctaText: "Reset Password",
      ctaUrl: `${liveDomain}/login`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>Pa1</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 20px;">A password reset request was received for your account on <strong>ZeePrep LMS</strong>.</p>`,
    },
    {
      type: "Email Verification",
      subject: "Verify Your ZeePrep Email Address",
      ctaText: "Verify Email Address",
      ctaUrl: `${liveDomain}/login`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>Pa1</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 20px;">Please confirm and verify your email address to complete your account setup on <strong>ZeePrep LMS</strong>.</p>`,
    },
    {
      type: "Welcome Email",
      subject: "Welcome to ZeePrep LMS Platform",
      ctaText: "Go to Dashboard",
      ctaUrl: `${liveDomain}/student`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>Pa1</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">Welcome to the official <strong>ZeePrep Exam & Assessment Portal</strong> for <strong>Cambridge Court Group Of Schools</strong>.</p>`,
    },
    {
      type: "Exam Assigned",
      subject: "New Assessment Assigned: Class 10 CBSE Science Mid-Term Assessment",
      ctaText: "View Assigned Exam",
      ctaUrl: `${liveDomain}/student/assessments`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>Pa1</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">A new examination <strong>"Class 10 CBSE Science Mid-Term Assessment"</strong> has been scheduled and assigned to your class.</p>`,
    },
    {
      type: "Exam Reminder",
      subject: "Reminder: Assessment Closing Soon - Class 10 CBSE Mathematics Test",
      ctaText: "Start Exam",
      ctaUrl: `${liveDomain}/student/assessments`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>Pa1</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">Your assigned assessment <strong>"Class 10 CBSE Mathematics Test"</strong> will close soon. Click below to begin your attempt.</p>`,
    },
    {
      type: "Scorecard Ready",
      subject: "Official Diagnostic Scorecard Ready: Physics Chapter 4 Assessment",
      ctaText: "View Report",
      ctaUrl: `${liveDomain}/student/results`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>Pa1</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">Your attempt for <strong>"Physics Chapter 4 Assessment"</strong> has been graded.</p>
        <div style="background-color: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 16px; padding: 18px; margin: 18px 0;">
          <p style="margin: 0; font-size: 14px; font-weight: 800; color: #065F46;">Overall Score: 92% | Status: Exemplary Performance (Distinction)</p>
        </div>`,
    },
    {
      type: "Account Activated",
      subject: "Your ZeePrep Account is Activated",
      ctaText: "Access Portal",
      ctaUrl: `${liveDomain}/teacher`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>Pa1</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">Your ZeePrep account has been successfully activated and is ready for use.</p>`,
    },
  ];

  for (let i = 0; i < templates.length; i++) {
    const t = templates[i];
    const htmlEmail = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${t.subject}</title>
</head>
<body style="margin:0; padding:0; background-color:#F8FAFC; font-family:'Segoe UI', -apple-system, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC; padding:40px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px; background-color:#FFFFFF; border-radius:24px; border:1px solid #E2E8F0; overflow:hidden; box-shadow:0 10px 30px rgba(15,23,42,0.05);">
          <tr>
            <td style="background: linear-gradient(135deg, #4F46E5 0%, #3730A3 100%); padding: 32px 30px; text-align: center;">
              <span style="display:inline-block; background:rgba(255,255,255,0.2); border:1px solid rgba(255,255,255,0.3); color:#FFFFFF; font-weight:900; font-size:11px; padding:5px 16px; border-radius:20px; text-transform:uppercase; letter-spacing:0.08em; margin-bottom:12px;">
                Cambridge Court Group Of Schools
              </span>
              <h1 style="color:#FFFFFF; font-size:22px; font-weight:900; margin:8px 0 0 0;">
                ZeePrep Assessment Portal
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 36px 32px; background-color: #FFFFFF;">
              ${t.body}
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 28px 0;">
                <tr>
                  <td align="center">
                    <a href="${t.ctaUrl}" target="_blank" style="background-color:#4F46E5; color:#FFFFFF; font-size:15px; font-weight:800; padding:15px 32px; border-radius:14px; text-decoration:none; display:inline-block; box-shadow:0 6px 20px rgba(79,70,229,0.25);">
                      ${t.ctaText} &rarr;
                    </a>
                  </td>
                </tr>
              </table>
              <p style="font-size: 12px; color: #94A3B8; text-align: center; margin-top: 24px; line-height: 1.5;">
                If the button above does not work, copy and paste this link into your browser:<br>
                <a href="${t.ctaUrl}" style="color: #4F46E5; text-decoration: underline;">${t.ctaUrl}</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F8FAFC; border-top:1px solid #F1F5F9; padding:24px 30px; text-align:center;">
              <p style="margin:0; font-size:11px; color:#64748B; font-weight:600;">Official Notification System • Cambridge Court Group Of Schools • ZeePrep Portal</p>
              <p style="margin:6px 0 0 0; font-size:10px; color:#94A3B8;">© 2026 ZeePrep LMS Platform. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    try {
      const info = await transporter.sendMail({
        from: `"ZeePrep LMS Portal" <${smtpUser}>`,
        to: targetEmail,
        subject: t.subject,
        html: htmlEmail,
      });
      console.log(`[${i + 1}/10] Dispatched "${t.type}" -> MessageID: ${info.messageId}`);
    } catch (err) {
      console.error(`[${i + 1}/10] Error sending "${t.type}":`, err.message);
    }
  }

  console.log(`\n======================================================`);
  console.log(`All 10 updated emails delivered directly to ${targetEmail}!`);
  console.log(`======================================================\n`);
  process.exit(0);
}

sendAll10Emails();
