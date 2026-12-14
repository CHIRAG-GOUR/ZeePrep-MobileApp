import { inMySchool, mySchoolId } from "@/lib/firestore";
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
 * Super Admin creates a new invitation link for Students or Administrators.
 * Note: Teachers use the Trusted Domain self-registration or Teacher Registration Link workflow in teacher-auth.ts.
 */
export async function createInvitation(
  data: {
    role: UserRole;
    name: string;
    email: string;
    phone?: string;
    schoolName: string;
    schoolId?: string;
    permissions?: string[];
    grade?: string;
    section?: string;
    stream?: string;
  },
  createdByUid: string
): Promise<Invitation & { url: string }> {
  const token = generateInvitationToken();
  const cleanEmail = data.email.toLowerCase().trim();

  // 1. Check for duplicate pending invitation
  const existingInvs = await queryDocuments<Invitation>(COLLECTIONS.INVITATIONS, [
    where("email", "==", cleanEmail),
    where("status", "==", "pending"),
    ...inMySchool(),
  ]);
  if (existingInvs.length > 0) {
    throw new Error(`A pending invitation already exists for ${cleanEmail}. Use Resend Invitation instead.`);
  }

  const now = Timestamp.now();
  const expiresAt = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const baseUrl = getAppBaseUrl();
  const inviteUrl = `${baseUrl}/invite/${token}`;

  const newInvitation: Invitation = {
    id: token,
    token,
    role: data.role,
    status: "pending",
    email: cleanEmail,
    name: data.name,
    phone: data.phone || "",
    schoolName: data.schoolName || "Cambridge Court World School",
    schoolId: data.schoolId || mySchoolId(),
    permissions: data.permissions || [],
    grade: data.grade || "6",
    section: data.section || "A",
    stream: data.stream || "",
    expiresAt,
    createdAt: now,
    createdBy: createdByUid,
    used: false,
  };

  await setDocument(COLLECTIONS.INVITATIONS, token, newInvitation);

  return {
    ...newInvitation,
    url: inviteUrl,
  };
}

/**
 * Validate invitation token.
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
    return { valid: false, reason: "This invitation link has already been used." };
  }

  if (invitation.status === "cancelled") {
    return { valid: false, reason: "This invitation has been cancelled." };
  }

  const nowMillis = Date.now();
  const expiresMillis = invitation.expiresAt ? invitation.expiresAt.toMillis() : 0;

  if (expiresMillis < nowMillis) {
    return { valid: false, reason: "This invitation link has expired." };
  }

  return { valid: true, invitation };
}

/**
 * Mark invitation as accepted upon user registration.
 */
export async function acceptInvitation(token: string, userUid: string): Promise<void> {
  const now = Timestamp.now();
  await setDocument(COLLECTIONS.INVITATIONS, token, {
    status: "accepted",
    used: true,
    acceptedAt: now,
  });
}

/**
 * Resend invitation link.
 */
export async function resendInvitation(token: string, performedByUid: string): Promise<{ url: string }> {
  const invitation = await getDocument<Invitation>(COLLECTIONS.INVITATIONS, token);
  if (!invitation) throw new Error("Invitation not found");

  const newExpiresAt = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await setDocument(COLLECTIONS.INVITATIONS, token, {
    status: "pending",
    used: false,
    expiresAt: newExpiresAt,
  });

  const baseUrl = getAppBaseUrl();
  return { url: `${baseUrl}/invite/${token}` };
}

/**
 * Cancel invitation.
 */
export async function cancelInvitation(token: string, performedByUid: string): Promise<void> {
  await setDocument(COLLECTIONS.INVITATIONS, token, {
    status: "cancelled",
  });
}

/**
 * Query invitations.
 */
export async function getInvitations(statusFilter?: InvitationStatus): Promise<Invitation[]> {
  const constraints = [...(statusFilter ? [where("status", "==", statusFilter)] : []), ...inMySchool()];
  return queryDocuments<Invitation>(COLLECTIONS.INVITATIONS, constraints);
}
