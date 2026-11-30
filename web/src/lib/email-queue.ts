import { writeBatch, collection, doc, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface QueueEmailTask {
  to: string;
  name: string;
  role: "admin" | "teacher" | "student";
  schoolName: string;
  inviteUrl: string;
  password?: string;
  type: string;
}

/**
 * High-Volume Mass Email Queue Dispatcher.
 * Uses Firestore Batched Writes (500 per chunk) to enqueue thousands of parallel invitation emails safely.
 */
export async function enqueueMassInvitations(
  tasks: QueueEmailTask[],
  onProgress?: (sent: number, total: number) => void
): Promise<{ totalEnqueued: number; batchCount: number }> {
  console.log(`[EmailQueue] Preparing mass dispatch queue for ${tasks.length} recipient emails...`);

  const BATCH_SIZE = 450; // Safe chunk under 500 limit
  let totalEnqueued = 0;
  let batchCount = 0;

  for (let i = 0; i < tasks.length; i += BATCH_SIZE) {
    const chunk = tasks.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);

    for (const task of chunk) {
      const mailRef = doc(collection(db, "mail"));

      const liveDomain = "https://zeeprep01.web.app";
      const ctaUrl = task.inviteUrl || `${liveDomain}/invite/default`;

      const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>ZeePrep Invitation</title></head>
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
                ZeePrep Assessment Portal
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 36px 32px; background-color: #FFFFFF;">
              <p style="font-size: 15px; font-weight: 600; color: #1E293B;">Dear <strong>${task.name}</strong>,</p>
              <p style="font-size: 14px; color: #475569;">You have been officially invited to join <strong>${task.schoolName}</strong> on the ZeePrep Portal.</p>
              <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 16px; padding: 20px; margin: 20px 0;">
                <p style="margin: 0 0 8px 0; font-size: 11px; font-weight: 800; color: #4F46E5; text-transform: uppercase;">Your Login Credentials</p>
                <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Email ID:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">${task.to}</code></p>
                <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Temporary Password:</strong> <code style="color: #4F46E5; font-weight: 700; background: #EEF2FF; padding: 2px 8px; border-radius: 6px;">${task.password || "ZeePrep@2026"}</code></p>
                <p style="margin: 6px 0; font-size: 14px; color: #334155;"><strong>Role:</strong> <span style="font-weight: 800; color: #4338CA;">${task.role.toUpperCase()}</span></p>
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 28px 0;">
                <tr>
                  <td align="center">
                    <a href="${ctaUrl}" target="_blank" style="background-color:#4F46E5; color:#FFFFFF; font-size:15px; font-weight:800; padding:15px 32px; border-radius:14px; text-decoration:none; display:inline-block;">
                      Activate Account &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F8FAFC; border-top:1px solid #F1F5F9; padding:24px 30px; text-align:center;">
              <p style="margin:0; font-size:11px; color:#64748B;">Official Notification System • Cambridge Court Group Of Schools • ZeePrep Portal</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `;

      batch.set(mailRef, {
        to: [task.to],
        message: {
          subject: `You're Invited to Join ZeePrep (${task.role.toUpperCase()})`,
          text: `Welcome to ZeePrep - ${task.schoolName}`,
          html: htmlContent,
        },
        createdAt: Timestamp.now(),
        status: "pending",
      });
    }

    await batch.commit();
    totalEnqueued += chunk.length;
    batchCount++;

    if (onProgress) {
      onProgress(totalEnqueued, tasks.length);
    }
  }

  console.log(`[EmailQueue] Successfully enqueued ${totalEnqueued} invitation emails across ${batchCount} batches.`);
  return { totalEnqueued, batchCount };
}
