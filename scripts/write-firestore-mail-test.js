const { initializeApp } = require("firebase/app");
const { getFirestore, collection, addDoc, Timestamp } = require("firebase/firestore");

const firebaseConfig = {
  projectId: "zeeprep01",
  authDomain: "zeeprep01.firebaseapp.com",
  storageBucket: "zeeprep01.firebasestorage.app",
  messagingSenderId: "1032565153081",
  appId: "1:1032565153081:web:48015a20f9cb2ad345dce8",
  apiKey: "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function dispatchAllEmailsToFirestore() {
  const targetEmail = "pa1@skillizee.io";
  console.log(`\n======================================================`);
  console.log(`[Firestore Mail Trigger] Dispatching 10 Emails to ${targetEmail}`);
  console.log(`======================================================\n`);

  const baseUrl = "https://zeeprep.web.app";

  const templates = [
    {
      type: "admin_invitation",
      subject: "You're Invited to Join ZeePrep as an Administrator",
      ctaText: "Join as Administrator",
      ctaUrl: `${baseUrl}/invite/inv_admin_test_123`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear Administrator <strong>Pa1</strong>,</p><p style="font-size: 14px; color: #475569;">The Super Administrator has appointed you as an Administrator for Cambridge Court World School on the ZeePrep LMS Platform.</p>`,
    },
    {
      type: "teacher_invitation",
      subject: "You're Invited to Join ZeePrep as a Teacher",
      ctaText: "Join as Teacher",
      ctaUrl: `${baseUrl}/invite/inv_teacher_test_456`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear Faculty Member <strong>Pa1</strong>,</p><p style="font-size: 14px; color: #475569;">The Super Administrator has created your official Teacher Account for Cambridge Court International School on the ZeePrep Exam Portal.</p>`,
    },
    {
      type: "student_invitation",
      subject: "Welcome to ZeePrep – Your Learning Journey Begins",
      ctaText: "Activate Student Account",
      ctaUrl: `${baseUrl}/invite/inv_student_test_789`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear Student <strong>Pa1</strong>,</p><p style="font-size: 14px; color: #475569;">You have been officially enrolled as a Student at Cambridge Court High School on the ZeePrep Exam Portal.</p>`,
    },
    {
      type: "password_reset",
      subject: "Reset Your ZeePrep Password",
      ctaText: "Reset Password",
      ctaUrl: `${baseUrl}/login`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear <strong>Pa1</strong>,</p><p style="font-size: 14px; color: #475569;">A password reset request was received for your account on ZeePrep LMS.</p>`,
    },
    {
      type: "email_verification",
      subject: "Verify Your ZeePrep Email Address",
      ctaText: "Verify Email Address",
      ctaUrl: `${baseUrl}/login`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear <strong>Pa1</strong>,</p><p style="font-size: 14px; color: #475569;">Please confirm and verify your email address to complete your account setup on ZeePrep LMS.</p>`,
    },
    {
      type: "welcome",
      subject: "Welcome to ZeePrep LMS Platform",
      ctaText: "Go to Dashboard",
      ctaUrl: `${baseUrl}/student`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear <strong>Pa1</strong>,</p><p style="font-size: 14px; color: #475569;">Welcome to the official ZeePrep Exam & Assessment Portal.</p>`,
    },
    {
      type: "exam_assigned",
      subject: "New Assessment Assigned: Class 10 CBSE Science Mid-Term Assessment",
      ctaText: "View Assigned Exam",
      ctaUrl: `${baseUrl}/student/assessments`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear <strong>Pa1</strong>,</p><p style="font-size: 14px; color: #475569;">A new examination "Class 10 CBSE Science Mid-Term Assessment" has been scheduled for your class.</p>`,
    },
    {
      type: "exam_reminder",
      subject: "Reminder: Assessment Closing Soon - Class 10 CBSE Mathematics Test",
      ctaText: "Start Exam",
      ctaUrl: `${baseUrl}/student/assessments`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear <strong>Pa1</strong>,</p><p style="font-size: 14px; color: #475569;">Your assigned assessment "Class 10 CBSE Mathematics Test" will close soon. Click below to begin your exam attempt.</p>`,
    },
    {
      type: "report_available",
      subject: "Official Diagnostic Scorecard Ready: Physics Electricity Assessment",
      ctaText: "View Report",
      ctaUrl: `${baseUrl}/student/results`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear <strong>Pa1</strong>,</p><p style="font-size: 14px; color: #475569;">Your attempt for "Physics Electricity Assessment" has been graded. Overall Score: 92% (Exemplary Performance).</p>`,
    },
    {
      type: "account_activated",
      subject: "Your ZeePrep Account is Activated",
      ctaText: "Access Portal",
      ctaUrl: `${baseUrl}/teacher`,
      body: `<p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear <strong>Pa1</strong>,</p><p style="font-size: 14px; color: #475569;">Your ZeePrep account has been successfully activated and is ready for use.</p>`,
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
<body style="margin:0; padding:0; background-color:#F8FAFC; font-family:'Segoe UI', sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC; padding:40px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px; background-color:#FFFFFF; border-radius:24px; border:1px solid #E2E8F0; overflow:hidden;">
          <tr>
            <td style="background: linear-gradient(135deg, #4F46E5 0%, #3730A3 100%); padding: 32px 30px; text-align: center;">
              <span style="display:inline-block; background:rgba(255,255,255,0.2); border:1px solid rgba(255,255,255,0.3); color:#FFFFFF; font-weight:900; font-size:11px; padding:4px 14px; border-radius:20px; text-transform:uppercase;">
                Cambridge Court School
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
                    <a href="${t.ctaUrl}" target="_blank" style="background-color:#4F46E5; color:#FFFFFF; font-size:15px; font-weight:800; padding:15px 32px; border-radius:14px; text-decoration:none; display:inline-block;">
                      ${t.ctaText} &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F8FAFC; border-top:1px solid #F1F5F9; padding:24px 30px; text-align:center;">
              <p style="margin:0; font-size:11px; color:#64748B;">Official Notification System • ZeePrep Assessment Portal</p>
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
      const docRef = await addDoc(collection(db, "mail"), {
        to: [targetEmail],
        message: {
          subject: t.subject,
          text: t.body.replace(/<[^>]*>?/gm, ""),
          html: htmlEmail,
        },
        createdAt: Timestamp.now(),
      });
      console.log(`[${i + 1}/10] Inserted ${t.type} into /mail collection (Doc ID: ${docRef.id})`);
    } catch (err) {
      console.error(`[${i + 1}/10] Failed inserting ${t.type}:`, err.message);
    }
  }

  console.log(`\n======================================================`);
  console.log(`Completed writing all 10 email documents to Firestore /mail!`);
  console.log(`======================================================\n`);
  process.exit(0);
}

dispatchAllEmailsToFirestore();
