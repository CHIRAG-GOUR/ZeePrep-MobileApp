import { Timestamp } from "firebase/firestore";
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

  // Dispatch Email with Role-Tailored Button via API & Firestore Trigger
  try {
    const inviteUrl = `https://zeeprep.web.app/invite/${token}`;

    fetch("/api/email/welcome", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "invitation",
        name: data.name,
        email: data.email,
        role: data.role,
        schoolName: data.schoolName,
        inviteUrl,
      }),
    }).catch(() => {});
  } catch { }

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

  try {
    const inviteUrl = `https://zeeprep.web.app/invite/${token}`;
    fetch("/api/email/welcome", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "invitation",
        name: invitation.name,
        email: invitation.email,
        role: invitation.role,
        schoolName: invitation.schoolName,
        inviteUrl,
      }),
    }).catch(() => {});
  } catch { }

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
