const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: "pa1@skillizee.io",
    pass: "ecbecpdtvytsqsme",
  },
  headers: {
    "X-Mailer": "ZeePrep LMS Email Dispatcher v3.0",
    "X-Auto-Response-Suppress": "All",
  },
});

function generateLoginId(role) {
  const prefixes = { teacher: "TCH", admin: "ADM", student: "STU", superadmin: "SUP" };
  const prefix = prefixes[role] || "USR";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let rand = "";
  for (let i = 0; i < 6; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `ZP-${prefix}-${rand}`;
}

function generateSecurePassword() {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const special = "#@!$%&";
  const pick = (s) => s[Math.floor(Math.random() * s.length)];
  let pwd = [pick(upper), pick(lower), pick(digits), pick(digits), pick(special)];
  const pool = upper + lower + digits;
  for (let i = 0; i < 5; i++) pwd.push(pick(pool));
  for (let i = pwd.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pwd[i], pwd[j]] = [pwd[j], pwd[i]];
  }
  return pwd.join("");
}

async function sendFreshEmail() {
  const targetEmail = "professorheist101@gmail.com";
  const targetName = "Professor Heist";
  const role = "teacher";
  const schoolName = "Cambridge Court World School";

  const newLoginId = generateLoginId(role);
  const newPassword = generateSecurePassword();

  const loginUrl = "http://localhost:3000/login";
  const subject = `Official Invitation: Join ZeePrep LMS as ${role.toUpperCase()}`;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>${subject}</title></head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding: 30px 10px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width: 560px; background: #ffffff; border-radius: 20px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.05);">
          <tr>
            <td style="background: linear-gradient(135deg, #4F46E5 0%, #3730A3 100%); padding: 28px 24px; text-align: center;">
              <h1 style="color: #ffffff; font-size: 20px; margin: 0; font-weight: 800;">ZeePrep LMS Invitation</h1>
              <p style="color: #e0e7ff; font-size: 12px; margin: 4px 0 0 0;">${schoolName}</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 28px 24px;">
              <p style="font-size: 14px; color: #1e293b; margin-top: 0;">Dear <strong>${targetName}</strong>,</p>
              <p style="font-size: 13px; color: #475569; line-height: 1.6;">
                You have been officially invited to join <strong>${schoolName}</strong> on the <strong>ZeePrep LMS Exam Platform</strong> as a <strong>${role.toUpperCase()}</strong>.
              </p>

              <div style="background: #F8FAFC; border-radius: 14px; padding: 18px; margin: 20px 0; border: 1px dashed #CBD5E1;">
                <p style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; color: #475569; font-weight: 800; margin: 0 0 12px 0;">🔑 Your New Official Login Credentials</p>
                <table width="100%" style="font-size: 13px; color: #1E293B;">
                  <tr>
                    <td style="padding: 6px 0; color: #64748B; width: 130px;"><strong>Login ID:</strong></td>
                    <td style="padding: 6px 0; font-family: monospace; font-weight: bold; font-size: 15px; color: #4F46E5; letter-spacing: 1px;">${newLoginId}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748B;"><strong>Password:</strong></td>
                    <td style="padding: 6px 0;"><span style="font-family: monospace; font-weight: bold; color: #059669; background: #D1FAE5; padding: 4px 12px; border-radius: 6px; display: inline-block; font-size: 14px; letter-spacing: 0.5px;">${newPassword}</span></td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748B;"><strong>Email:</strong></td>
                    <td style="padding: 6px 0; font-weight: 600;">${targetEmail}</td>
                  </tr>
                </table>
              </div>

              <p style="font-size: 12px; color: #64748B; line-height: 1.6; background: #FEF3C7; padding: 10px 14px; border-radius: 10px; border: 1px solid #FDE68A;">
                ⚠️ <strong>You will be required to change your password after your first login.</strong>
              </p>

              <div style="text-align: center; margin: 24px 0;">
                <a href="${loginUrl}" style="background-color: #4F46E5; color: #ffffff; padding: 14px 32px; border-radius: 12px; font-weight: 800; font-size: 14px; text-decoration: none; display: inline-block;">
                  Sign In to ZeePrep →
                </a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  const mailOptions = {
    from: '"ZeePrep LMS Portal" <pa1@skillizee.io>',
    replyTo: "pa1@skillizee.io",
    to: targetEmail,
    subject: subject,
    text: `Dear ${targetName},\n\nYour fresh ZeePrep login credentials:\nLogin ID: ${newLoginId}\nPassword: ${newPassword}\nEmail: ${targetEmail}\n\nSign in at: ${loginUrl}`,
    html: htmlContent,
  };

  const info = await transporter.sendMail(mailOptions);
  console.log(`✅ Email sent successfully to ${targetEmail}! Message ID: ${info.messageId}`);
  console.log("=========================================");
  console.log(`Target Email: ${targetEmail}`);
  console.log(`New Login ID: ${newLoginId}`);
  console.log(`New Password: ${newPassword}`);
  console.log("=========================================");
}

sendFreshEmail().catch(console.error);
