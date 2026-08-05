import { NextResponse } from "next/server";
import { addDoc, collection, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: "Invalid JSON request body" }, { status: 400 });
    }

    const {
      type = "welcome",
      name = "User",
      email,
      password,
      role = "student",
      examTitle,
      score,
      passStatus,
      schoolName = "Cambridge Court Group Of Schools",
      inviteUrl,
    } = body;

    // Email validation
    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json({ success: false, error: "Valid recipient email address is required" }, { status: 400 });
    }

    console.log(`[EmailService] Dispatching ${type} email to ${email} (Role: ${role})`);

    const liveDomain = "https://zeeprep01.web.app";
    let subject = `Welcome to ZeePrep LMS - ${schoolName}`;
    let bodyContent = "";
    let ctaButtonText = "Access Portal";
    let ctaButtonUrl = inviteUrl || `${liveDomain}/login`;

    const normalizedRole = String(role).toLowerCase();

    if (type === "admin_invitation" || (type === "invitation" && (normalizedRole === "admin" || normalizedRole === "superadmin"))) {
      subject = "You're Invited to Join ZeePrep as an Administrator";
      ctaButtonText = "Join as Administrator";
      bodyContent = `
        <p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear Administrator <strong>${name}</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">
          The Super Administrator has appointed you as an <strong>Administrator</strong> for <strong>${schoolName}</strong> on the <strong>ZeePrep LMS Platform</strong>.
        </p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">
          You have administrative privileges to manage faculty rosters, enroll students, organize question banks, and access school-wide analytics.
        </p>
        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 16px; padding: 20px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0; font-size: 11px; font-weight: 800; color: #4F46E5; text-transform: uppercase; letter-spacing: 0.05em;">Your Login Credentials</p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Email ID:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">${email}</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Temporary Password:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">${password || "ZeePrep@2026"}</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Assigned Role:</strong> <span style="text-transform: uppercase; font-weight: 800; color: #4338CA;">ADMINISTRATOR</span></p>
        </div>
      `;
    } else if (type === "teacher_invitation" || (type === "invitation" && normalizedRole === "teacher")) {
      subject = "You're Invited to Join ZeePrep as a Teacher";
      ctaButtonText = "Join as Teacher";
      bodyContent = `
        <p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear Faculty Member <strong>${name}</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">
          The Super Administrator has created your official <strong>Teacher Account</strong> for <strong>${schoolName}</strong> on the <strong>ZeePrep LMS Exam Portal</strong>.
        </p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">
          You can now create assessments, upload Excel question banks, monitor live candidate sessions with strict anti-cheat tracking, and generate student report cards.
        </p>
        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 16px; padding: 20px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0; font-size: 11px; font-weight: 800; color: #4F46E5; text-transform: uppercase; letter-spacing: 0.05em;">Your Login Credentials</p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Email ID:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">${email}</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Temporary Password:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">${password || "ZeePrep@2026"}</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Assigned Role:</strong> <span style="text-transform: uppercase; font-weight: 800; color: #4338CA;">TEACHER / FACULTY</span></p>
        </div>
      `;
    } else if (type === "student_invitation" || (type === "invitation" && normalizedRole === "student")) {
      subject = "Welcome to ZeePrep – Your Learning Journey Begins";
      ctaButtonText = "Activate Student Account";
      bodyContent = `
        <p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear Student <strong>${name}</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">
          You have been officially enrolled as a <strong>Student</strong> at <strong>${schoolName}</strong> on the <strong>ZeePrep Exam Portal</strong>.
        </p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">
          Log into your student portal to take online practice tests, view teacher study notes, and track your diagnostic progress scorecards.
        </p>
        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 16px; padding: 20px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0; font-size: 11px; font-weight: 800; color: #4F46E5; text-transform: uppercase; letter-spacing: 0.05em;">Your Login Credentials</p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Email ID:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">${email}</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Temporary Password:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">${password || "ZeePrep@2026"}</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Institution:</strong> <span style="font-weight: 700; color: #1E293B;">${schoolName}</span></p>
        </div>
      `;
    } else if (type === "password_reset") {
      subject = "Reset Your ZeePrep Password";
      ctaButtonText = "Reset Password";
      ctaButtonUrl = `${liveDomain}/login`;
      bodyContent = `
        <p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>${name || email}</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 20px;">
          A password reset request was received for your account on <strong>ZeePrep LMS</strong>.
        </p>
        <p style="font-size: 13px; color: #64748B; margin-bottom: 24px;">
          If you requested this change, please click the secure button below to set your new password:
        </p>
      `;
    } else if (type === "email_verification") {
      subject = "Verify Your ZeePrep Email Address";
      ctaButtonText = "Verify Email Address";
      ctaButtonUrl = `${liveDomain}/login`;
      bodyContent = `
        <p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>${name || email}</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 20px;">
          Please confirm and verify your email address to complete your account setup on <strong>ZeePrep LMS</strong>.
        </p>
      `;
    } else if (type === "exam_assigned") {
      subject = `New Assessment Assigned: ${examTitle || "Academic Assessment"}`;
      ctaButtonText = "View Assigned Exam";
      ctaButtonUrl = `${liveDomain}/student/assessments`;
      bodyContent = `
        <p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>${name}</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">
          A new examination <strong>"${examTitle || "Academic Assessment"}"</strong> has been scheduled and assigned to your class at <strong>${schoolName}</strong>.
        </p>
      `;
    } else if (type === "exam_reminder") {
      subject = `Reminder: Assessment Closing Soon - ${examTitle || "Exam"}`;
      ctaButtonText = "Start Exam";
      ctaButtonUrl = `${liveDomain}/student/assessments`;
      bodyContent = `
        <p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>${name}</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">
          Your assigned assessment <strong>"${examTitle || "Terminal Examination"}"</strong> will close soon. Click below to begin your exam attempt.
        </p>
      `;
    } else if (type === "report_available" || type === "exam_completed") {
      subject = `Official Diagnostic Scorecard Ready: ${examTitle || "Assessment Evaluation"}`;
      ctaButtonText = "View Report";
      ctaButtonUrl = `${liveDomain}/student/results`;
      bodyContent = `
        <p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>${name}</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">
          Your attempt for <strong>"${examTitle || "Examination"}"</strong> has been graded by your faculty.
        </p>
        <div style="background-color: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 16px; padding: 18px; margin: 18px 0;">
          <p style="margin: 0; font-size: 14px; font-weight: 800; color: #065F46;">Overall Score: ${score || "85%"} | Status: ${passStatus || "Passed"}</p>
        </div>
      `;
    } else {
      // Welcome Email
      subject = `Welcome to ZeePrep LMS Platform`;
      ctaButtonText = "Go to Dashboard";
      ctaButtonUrl = `${liveDomain}/student`;
      bodyContent = `
        <p style="font-size: 15px; font-weight: 600; color: #1E293B; margin-bottom: 12px;">Dear <strong>${name}</strong>,</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 16px;">
          Welcome to the official <strong>ZeePrep Exam & Assessment Portal</strong> for <strong>${schoolName}</strong>.
        </p>
      `;
    }

    // High-Deliverability HTML Email Template
    const htmlEmail = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F8FAFC; padding: 40px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; background-color: #FFFFFF; border-radius: 24px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.05);">
          
          <!-- Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #4F46E5 0%, #3730A3 100%); padding: 32px 30px; text-align: center;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center">
                    <span style="display: inline-block; background-color: rgba(255, 255, 255, 0.2); border: 1px solid rgba(255, 255, 255, 0.3); color: #FFFFFF; font-weight: 900; font-size: 11px; padding: 5px 16px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 12px;">
                      Cambridge Court Group Of Schools
                    </span>
                    <h1 style="color: #FFFFFF; font-size: 22px; font-weight: 900; margin: 8px 0 0 0; font-family: 'Segoe UI', sans-serif;">
                      ZeePrep Assessment Portal
                    </h1>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding: 36px 32px; background-color: #FFFFFF;">
              ${bodyContent}

              <!-- Theme Styled CTA Button -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 28px 0;">
                <tr>
                  <td align="center">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${ctaButtonUrl}" style="height:50px;v-text-anchor:middle;width:240px;" arcsize="24%" stroke="f" fillcolor="#4F46E5">
                      <w:anchorlock/>
                      <center style="color:#ffffff;font-family:sans-serif;font-size:15px;font-weight:bold;">${ctaButtonText}</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="${ctaButtonUrl}" target="_blank" style="background-color: #4F46E5; color: #FFFFFF; font-size: 15px; font-weight: 800; padding: 15px 32px; border-radius: 14px; text-decoration: none; display: inline-block; box-shadow: 0 6px 20px rgba(79, 70, 229, 0.25); letter-spacing: 0.02em; transition: all 0.2s;">
                      ${ctaButtonText} &rarr;
                    </a>
                    <!--<![endif]-->
                  </td>
                </tr>
              </table>

              <p style="font-size: 12px; color: #94A3B8; text-align: center; margin-top: 24px; line-height: 1.5;">
                If the button above does not work, copy and paste this link into your browser:<br>
                <a href="${ctaButtonUrl}" style="color: #4F46E5; text-decoration: underline;">${ctaButtonUrl}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F8FAFC; border-top: 1px solid #F1F5F9; padding: 24px 30px; text-align: center;">
              <p style="margin: 0; font-size: 11px; color: #64748B; font-weight: 600;">
                Official Notification System • Cambridge Court Group Of Schools • ZeePrep Portal
              </p>
              <p style="margin: 6px 0 0 0; font-size: 10px; color: #94A3B8;">
                © 2026 ZeePrep LMS Platform. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    // 1. Write Audit Record to Firestore /mail Collection
    let firestoreQueued = false;
    try {
      await addDoc(collection(db, "mail"), {
        to: [email],
        message: {
          subject: subject,
          text: bodyContent.replace(/<[^>]*>?/gm, ""),
          html: htmlEmail,
        },
        createdAt: Timestamp.now(),
      });
      firestoreQueued = true;
    } catch (fsErr) {
      console.warn("[EmailService] Warning: Could not write to Firestore /mail collection:", fsErr);
    }

    // 2. Direct Dispatch via Nodemailer SMTP with Fallback
    const firebaseSmtpUser = process.env.FIREBASE_SMTP_USER || process.env.SMTP_USER || "pa1@skillizee.io";
    const firebaseSmtpPass = process.env.FIREBASE_SMTP_PASS || process.env.SMTP_PASS || "ecbecpdtvytsqsme";
    const firebaseSmtpHost = process.env.FIREBASE_SMTP_HOST || process.env.SMTP_HOST || "smtp.gmail.com";
    const firebaseSmtpPort = Number(process.env.FIREBASE_SMTP_PORT || process.env.SMTP_PORT) || 465;

    let smtpDispatched = false;
    let smtpError: string | null = null;

    if (firebaseSmtpUser && firebaseSmtpPass) {
      try {
        const nodemailer = await import("nodemailer");
        const transporter = nodemailer.createTransport({
          host: firebaseSmtpHost,
          port: firebaseSmtpPort,
          secure: firebaseSmtpPort === 465,
          auth: {
            user: firebaseSmtpUser,
            pass: firebaseSmtpPass,
          },
          headers: {
            "X-Mailer": "ZeePrep LMS Email Dispatcher",
            "X-Auto-Response-Suppress": "All",
            "Precedence": "bulk",
          },
        });

        await transporter.sendMail({
          from: `"ZeePrep LMS Portal" <${firebaseSmtpUser}>`,
          to: email,
          subject: subject,
          html: htmlEmail,
        });

        smtpDispatched = true;
        console.log(`[EmailService] Successfully sent ${type} email via Nodemailer SMTP to ${email}`);
      } catch (smtpErr: unknown) {
        const errMessage = smtpErr instanceof Error ? smtpErr.message : "SMTP Connection error";
        smtpError = errMessage;
        console.warn("[EmailService] Nodemailer SMTP Dispatch error:", smtpErr);
      }
    }

    return NextResponse.json({
      success: smtpDispatched || firestoreQueued,
      smtpDispatched,
      firestoreQueued,
      smtpError,
      provider: "Gmail SMTP Direct",
      message: `${type} email processed for ${email}`,
    });
  } catch (err: unknown) {
    const errObj = err as { message?: string };
    return NextResponse.json({ success: false, error: errObj?.message || "Failed to dispatch email" }, { status: 500 });
  }
}
