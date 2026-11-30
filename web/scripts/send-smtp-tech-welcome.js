/* eslint-disable @typescript-eslint/no-require-imports */
const nodemailer = require("nodemailer");

async function sendTechSuperAdminWelcome() {
  const targetEmail = "tech@skillizee.io";
  const smtpUser = "pa1@skillizee.io";
  const smtpPass = "ecbecpdtvytsqsme";

  console.log(`\nDispatching Super Admin Credentials email to ${targetEmail}...`);

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  const liveDomain = "https://zeeprep01.web.app";

  const htmlEmail = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>ZeePrep Super Admin Account Credentials</title>
</head>
<body style="margin:0; padding:0; background-color:#F8FAFC; font-family:'Segoe UI', sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC; padding:40px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px; background-color:#FFFFFF; border-radius:24px; border:1px solid #E2E8F0; overflow:hidden;">
          <tr>
            <td style="background: linear-gradient(135deg, #4F46E5 0%, #3730A3 100%); padding: 32px 30px; text-align: center;">
              <span style="display:inline-block; background:rgba(255,255,255,0.2); border:1px solid rgba(255,255,255,0.3); color:#FFFFFF; font-weight:900; font-size:11px; padding:5px 16px; border-radius:20px; text-transform:uppercase;">
                Cambridge Court Group Of Schools
              </span>
              <h1 style="color:#FFFFFF; font-size:22px; font-weight:900; margin:8px 0 0 0;">
                ZeePrep Super Admin Portal
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 36px 32px; background-color: #FFFFFF;">
              <p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear Super Administrator <strong>Tech Admin</strong>,</p>
              <p style="font-size: 14px; color: #475569; line-height: 1.6;">Your Super Administrator account for <strong>Cambridge Court Group Of Schools</strong> on the <strong>ZeePrep LMS Platform</strong> has been provisioned.</p>
              <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 16px; padding: 20px; margin: 20px 0;">
                <p style="margin: 0 0 8px 0; font-size: 11px; font-weight: 800; color: #4F46E5; text-transform: uppercase;">Your Super Admin Credentials</p>
                <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Email ID:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">tech@skillizee.io</code></p>
                <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Password:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">787700</code></p>
                <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Role:</strong> <span style="font-weight: 800; color: #4338CA;">SUPER ADMIN</span></p>
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 28px 0;">
                <tr>
                  <td align="center">
                    <a href="${liveDomain}/login" target="_blank" style="background-color:#4F46E5; color:#FFFFFF; font-size:15px; font-weight:800; padding:15px 32px; border-radius:14px; text-decoration:none; display:inline-block;">
                      Login to Super Admin Portal &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F8FAFC; border-top:1px solid #F1F5F9; padding:24px 30px; text-align:center;">
              <p style="margin:0; font-size:11px; color:#64748B;">Official Super Admin System • Cambridge Court Group Of Schools • ZeePrep Portal</p>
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
      subject: "Your ZeePrep Super Admin Credentials & Access Details",
      html: htmlEmail,
    });
    console.log(`Dispatched Super Admin Email -> MessageID: ${info.messageId}`);
  } catch (err) {
    console.error(`Error sending email:`, err.message);
  }
}

sendTechSuperAdminWelcome();
