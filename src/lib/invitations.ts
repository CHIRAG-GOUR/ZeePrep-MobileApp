import { Timestamp, addDoc, collection } from "firebase/firestore";
import { db } from "./firebase";
import { getDocument, setDocument, queryDocuments, COLLECTIONS, where } from "./firestore";
import type { Invitation, InvitationStatus, UserRole } from "@/types";

/**
 * Helper to generate a secure random crypto token for single-use invitation links.
 */
export function generateInvitationToken(): string {
  if (typeof window !== "undefined" && window.crypto && window.crypto.randomUUID) {
    return "inv_" + window.crypto.randomUUID().replace(/-/g, "");
  }
  return "inv_" + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

/**
 * Helper to get current app base URL.
 */
export function getAppBaseUrl(): string {
  if (typeof window !== "undefined" && window.location.origin) {
    return window.location.origin;
  }
  return "https://zeeprep01.web.app";
}

/**
 * Helper to dispatch invitation email via Firestore mail collection + API fallback.
 */
export async function dispatchInvitationEmail(inv: {
  name: string;
  email: string;
  role: UserRole;
  schoolName: string;
  token: string;
}): Promise<void> {
  const baseUrl = getAppBaseUrl();
  const inviteUrl = `${baseUrl}/invite/${inv.token}`;
  const subject = `Official Invitation: Join ZeePrep LMS as ${inv.role.toUpperCase()}`;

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
              <p style="color: #e0e7ff; font-size: 12px; margin: 4px 0 0 0;">${inv.schoolName}</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 28px 24px;">
              <p style="font-size: 14px; color: #1e293b; margin-top: 0;">Dear <strong>${inv.name}</strong>,</p>
              <p style="font-size: 13px; color: #475569; line-height: 1.6;">
                You have been officially invited to join <strong>${inv.schoolName}</strong> on the <strong>ZeePrep LMS Exam Platform</strong> as a <strong>${inv.role.toUpperCase()}</strong>.
              </p>
              <p style="font-size: 13px; color: #475569; line-height: 1.6;">
                Click the secure activation button below to set up your account password and access your dashboard:
              </p>
              <div style="text-align: center; margin: 24px 0;">
                <a href="${inviteUrl}" style="background-color: #4F46E5; color: #ffffff; padding: 14px 28px; border-radius: 12px; font-weight: 800; font-size: 14px; text-decoration: none; display: inline-block;">
                  Activate Account &rarr;
                </a>
              </div>
              <p style="font-size: 11px; color: #94a3b8; word-break: break-all; text-align: center;">
                Invitation Link: <a href="${inviteUrl}" style="color: #4F46E5;">${inviteUrl}</a>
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

  // 1. Write to Firestore mail collection for background email trigger delivery
  try {
    await addDoc(collection(db, "mail"), {
      to: [inv.email.toLowerCase().trim()],
      message: {
        subject: subject,
        text: `Dear ${inv.name},\n\nYou are invited to join ${inv.schoolName} as ${inv.role}. Activate your account here: ${inviteUrl}`,
        html: htmlContent,
      },
      createdAt: Timestamp.now(),
    });
  } catch (fsErr) {
    console.warn("Firestore mail add error:", fsErr);
  }

  // 2. Call live Cloud Function email endpoint directly for instant delivery
  try {
    fetch("https://us-central1-zeeprep01.cloudfunctions.net/sendEmail", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: inv.email.toLowerCase().trim(),
        subject: subject,
        text: `Dear ${inv.name},\n\nYou are invited to join ${inv.schoolName} as ${inv.role}. Activate your account here: ${inviteUrl}`,
        html: htmlContent,
      }),
    }).catch((err) => console.warn("Cloud function email dispatch warning:", err));
  } catch {}
}

/**
 * Super Admin creates a new role-tailored invitation.
 */
export async function createInvitation(
  data: {
    role: UserRole;
    name: string;
    email: string;
    phone?: string;
    schoolName: string;
    // Admin
    permissions?: string[];
    // Teacher
    academicSession?: string;
    board?: string;
    assignedClasses?: string[];
    assignedSections?: string[];
    assignedSubjects?: string[];
    employeeId?: string;
    // Student
    rollNumber?: string;
    admissionNumber?: string;
    grade?: string;
    section?: string;
    stream?: string;
    parentEmail?: string;
  },
  createdByUid: string
): Promise<Invitation> {
  const token = generateInvitationToken();
  const now = Timestamp.now();
  const expiresAtMillis = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days default
  const expiresAt = Timestamp.fromMillis(expiresAtMillis);

  const newInvitation: Invitation = {
    id: token,
    token,
    role: data.role,
    status: "pending",
    email: data.email.toLowerCase().trim(),
    name: data.name,
    phone: data.phone || "",
    schoolName: data.schoolName || "Cambridge Court World School",
    permissions: data.permissions || [],
    academicSession: data.academicSession || "2026-2027",
    board: data.board || "CBSE",
    assignedClasses: data.assignedClasses || [],
    assignedSections: data.assignedSections || [],
    assignedSubjects: data.assignedSubjects || [],
    employeeId: data.employeeId || "",
    rollNumber: data.rollNumber || "",
    admissionNumber: data.admissionNumber || "",
    grade: data.grade || "6",
    section: data.section || "A",
    stream: data.stream || "",
    parentEmail: data.parentEmail || "",
    expiresAt,
    createdAt: now,
    createdBy: createdByUid,
    used: false,
  };

  // Save to Firestore invitations collection
  await setDocument(COLLECTIONS.INVITATIONS, token, newInvitation);

  // Log Audit Entry
  try {
    const auditId = "audit_" + Date.now();
    await setDocument(COLLECTIONS.AUDIT_LOGS, auditId, {
      id: auditId,
      action: "INVITATION_CREATED",
      performedBy: createdByUid,
      targetEmail: data.email,
      targetRole: data.role,
      token,
      timestamp: now,
    });
  } catch { }

  // Dispatch Email
  await dispatchInvitationEmail({
    name: data.name,
    email: data.email,
    role: data.role,
    schoolName: data.schoolName,
    token: token,
  });

  return newInvitation;
}

/**
 * Validate invitation token before allowing registration.
 */
export async function validateInvitationToken(token: string): Promise<{
  valid: boolean;
  invitation?: Invitation;
  reason?: string;
}> {
  if (!token) return { valid: false, reason: "Missing invitation token." };

  const invitation = await getDocument<Invitation>(COLLECTIONS.INVITATIONS, token);

  if (!invitation) {
    return { valid: false, reason: "Invitation not found. Please contact your Super Administrator." };
  }

  if (invitation.used || invitation.status === "accepted") {
    return { valid: false, reason: "This invitation link has already been used and activated." };
  }

  if (invitation.status === "cancelled") {
    return { valid: false, reason: "This invitation has been cancelled by the Administrator." };
  }

  const nowMillis = Date.now();
  const expiresMillis = invitation.expiresAt ? invitation.expiresAt.toMillis() : 0;

  if (expiresMillis < nowMillis) {
    return { valid: false, reason: "This invitation link has expired (valid for 7 days). Ask your Super Admin to resend." };
  }

  return { valid: true, invitation };
}

/**
 * Mark invitation as accepted upon user account setup.
 */
export async function acceptInvitation(token: string, userUid: string): Promise<void> {
  const now = Timestamp.now();
  await setDocument(COLLECTIONS.INVITATIONS, token, {
    status: "accepted",
    used: true,
    acceptedAt: now,
  });

  try {
    const auditId = "audit_" + Date.now();
    await setDocument(COLLECTIONS.AUDIT_LOGS, auditId, {
      id: auditId,
      action: "INVITATION_ACCEPTED",
      performedBy: userUid,
      token,
      timestamp: now,
    });
  } catch { }
}

/**
 * Resend invitation email and extend expiration.
 */
export async function resendInvitation(token: string, performedByUid: string): Promise<void> {
  const invitation = await getDocument<Invitation>(COLLECTIONS.INVITATIONS, token);
  if (!invitation) throw new Error("Invitation not found");

  const newExpiresAt = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await setDocument(COLLECTIONS.INVITATIONS, token, {
    status: "pending",
    used: false,
    expiresAt: newExpiresAt,
  });

  await dispatchInvitationEmail({
    name: invitation.name,
    email: invitation.email,
    role: invitation.role,
    schoolName: invitation.schoolName,
    token: token,
  });

  try {
    const auditId = "audit_" + Date.now();
    await setDocument(COLLECTIONS.AUDIT_LOGS, auditId, {
      id: auditId,
      action: "INVITATION_RESENT",
      performedBy: performedByUid,
      targetEmail: invitation.email,
      token,
      timestamp: Timestamp.now(),
    });
  } catch { }
}

/**
 * Cancel an invitation.
 */
export async function cancelInvitation(token: string, performedByUid: string): Promise<void> {
  await setDocument(COLLECTIONS.INVITATIONS, token, {
    status: "cancelled",
  });

  try {
    const auditId = "audit_" + Date.now();
    await setDocument(COLLECTIONS.AUDIT_LOGS, auditId, {
      id: auditId,
      action: "INVITATION_CANCELLED",
      performedBy: performedByUid,
      token,
      timestamp: Timestamp.now(),
    });
  } catch { }
}

/**
 * Query all invitations for Super Admin dashboard.
 */
export async function getInvitations(statusFilter?: InvitationStatus): Promise<Invitation[]> {
  const constraints = statusFilter ? [where("status", "==", statusFilter)] : [];
  return queryDocuments<Invitation>(COLLECTIONS.INVITATIONS, constraints);
}
