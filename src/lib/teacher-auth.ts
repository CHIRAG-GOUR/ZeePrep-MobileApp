import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
} from "firebase/auth";
import { auth } from "./firebase";
import { getDocument, setDocument, queryDocuments, COLLECTIONS, where } from "./firestore";
import { generateLoginId } from "./auth-provisioning";
import { Timestamp } from "firebase/firestore";
import { safeAsync, AppError, ErrorCode } from "./errors";
import type { User, TeacherApprovalNotification } from "@/types";
import { TRUSTED_TEACHER_DOMAINS } from "./constants";

export { TRUSTED_TEACHER_DOMAINS };

/**
 * Checks if an email belongs to an authorized trusted teacher domain.
 */
export function isTrustedTeacherDomain(email: string): boolean {
  if (!email || !email.includes("@")) return false;
  const domain = email.toLowerCase().trim().split("@")[1];
  return TRUSTED_TEACHER_DOMAINS.some(
    (td) => domain === td || domain.endsWith("." + td)
  );
}

/**
 * Creates Super Admin notification + queues fallback email when a new teacher requests approval.
 */
async function notifySuperAdminsForTeacherApproval(teacher: {
  uid: string;
  name: string;
  email: string;
  subject: string;
  grade: string;
  section: string;
  stream?: string;
}) {
  try {
    const notifId = `tan_${teacher.uid}_${Date.now()}`;
    const now = Timestamp.now();

    const notifDoc: TeacherApprovalNotification = {
      id: notifId,
      type: "TEACHER_APPROVAL_REQUEST",
      teacherUid: teacher.uid,
      teacherName: teacher.name,
      teacherEmail: teacher.email,
      subject: teacher.subject,
      requestedClass: teacher.grade,
      requestedSection: teacher.section,
      requestedStream: teacher.stream,
      createdAt: now,
      notifiedAt: now,
      status: "unseen",
      recipientSuperAdminIds: ["superadmin"],
    };

    await setDocument(COLLECTIONS.NOTIFICATIONS, notifId, notifDoc as any);

    // Queue fallback email to Super Admins in mail collection
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://zeeprep01.web.app";
    const approvalUrl = `${baseUrl}/admin/users?tab=approvals`;

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; padding: 24px; background-color: #f8fafc; color: #1e293b;">
        <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #e2e8f0; shadow: 0 4px 12px rgba(0,0,0,0.05);">
          <h2 style="color: #4f46e5; margin-top: 0; font-size: 20px; font-weight: 800;">ZeePrep – Teacher Approval Request Pending</h2>
          <p style="font-size: 14px; color: #475569; line-height: 1.6;">
            You have a new teacher approval request waiting in the <strong>ZeePrep Super Admin portal</strong>.
          </p>
          <div style="background-color: #f1f5f9; border-radius: 12px; padding: 16px; margin: 20px 0; font-size: 13px; color: #334155;">
            <p style="margin: 4px 0;"><strong>Teacher Name:</strong> ${teacher.name}</p>
            <p style="margin: 4px 0;"><strong>Email:</strong> ${teacher.email}</p>
            <p style="margin: 4px 0;"><strong>Subject:</strong> ${teacher.subject}</p>
            <p style="margin: 4px 0;"><strong>Requested Class & Section:</strong> Class ${teacher.grade} (${teacher.section}) ${teacher.stream ? `— ${teacher.stream}` : ""}</p>
            <p style="margin: 4px 0;"><strong>Request Time:</strong> ${new Date().toLocaleString()}</p>
          </div>
          <div style="text-align: center; margin-top: 28px;">
            <a href="${approvalUrl}" style="background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: bold; font-size: 14px; display: inline-block;">
              Open ZeePrep Approval Requests
            </a>
          </div>
          <p style="font-size: 11px; color: #94a3b8; text-align: center; margin-top: 24px;">
            Note: Passwords are never sent by email. All approval actions are performed securely inside the Super Admin portal.
          </p>
        </div>
      </div>
    `;

    // Enqueue mail task for Cloud Function / SMTP trigger
    await setDocument("mail", `mail_${notifId}`, {
      to: ["pa1@skillizee.io", "tech@skillizee.io"],
      message: {
        subject: "ZeePrep – Teacher Approval Request Pending",
        html: htmlContent,
      },
      createdAt: now,
    });
  } catch (err) {
    console.warn("[notifySuperAdminsForTeacherApproval] Warning:", err);
  }
}

// ─── 1. Teacher Email + Password Registration ──────────────────────────

export async function registerTeacherEmailPassword(data: {
  name: string;
  email: string;
  password: string;
  subject: string;
  grade: string;
  section: string;
  stream?: string;
  board?: string;
}): Promise<{ user: User; requiresApproval: boolean }> {
  return safeAsync(async () => {
    const cleanEmail = data.email.toLowerCase().trim();
    const isTrusted = isTrustedTeacherDomain(cleanEmail);

    // Check if duplicate user exists in Firestore
    try {
      const existingUsers = await queryDocuments<User>(COLLECTIONS.USERS, [
        where("email", "==", cleanEmail),
      ]);
      if (existingUsers.length > 0) {
        throw new Error(`An account with email ${cleanEmail} already exists. Please sign in instead.`);
      }
    } catch (e: any) {
      if (e?.message?.includes("already exists")) throw e;
    }

    // 1. Create Firebase Auth user account (Teacher sets their OWN password)
    let cred;
    try {
      cred = await createUserWithEmailAndPassword(auth, cleanEmail, data.password);
    } catch (authErr: any) {
      if (authErr?.code === "auth/email-already-in-use") {
        throw new Error(`An account with email ${cleanEmail} already exists. Please sign in instead.`);
      }
      throw authErr;
    }

    // 2. Send email verification
    try {
      await sendEmailVerification(cred.user);
    } catch { }

    const loginId = generateLoginId("teacher");
    const now = Timestamp.now();

    const status = isTrusted ? "active" : "pending";
    const approvalStatus = isTrusted ? "approved" : "pending";

    // 3. Build Firestore User Profile (NO PASSWORDS stored!)
    const newUser: User = {
      uid: cred.user.uid,
      loginId,
      name: data.name.trim(),
      email: cleanEmail,
      role: "teacher",
      status,
      approvalStatus,
      emailVerified: cred.user.emailVerified || false,
      accountType: isTrusted ? "trusted" : "exception",
      schoolName: "Cambridge Court Group Of Schools",
      subject: data.subject.trim(),
      grade: data.grade,
      section: data.section,
      stream: data.stream || "",
      board: data.board || "CBSE",
      // Academic Permissions (Active if trusted, pending approval if untrusted)
      classIds: isTrusted ? [`class-${data.grade}`] : [],
      subjectIds: isTrusted ? [data.subject] : [],
      assignedSections: isTrusted ? [data.section] : [],
      requestedSubject: data.subject.trim(),
      requestedGrade: data.grade,
      requestedSection: data.section,
      requestedStream: data.stream || "",
      createdAt: now,
      updatedAt: now,
      createdBy: isTrusted ? "self_trusted_domain" : "self_untrusted_request",
    };

    if (isTrusted) {
      newUser.approvedAt = now;
      newUser.approvedBy = "auto_trusted_domain";
    }

    await setDocument(COLLECTIONS.USERS, cred.user.uid, newUser);

    // Reserve Login ID
    await setDocument(COLLECTIONS.LOGIN_IDS, loginId, {
      uid: cred.user.uid,
      email: cleanEmail,
      role: "teacher",
      createdAt: now,
    });

    // If untrusted, create Super Admin notification & email fallback
    if (!isTrusted) {
      await notifySuperAdminsForTeacherApproval({
        uid: cred.user.uid,
        name: data.name.trim(),
        email: cleanEmail,
        subject: data.subject,
        grade: data.grade,
        section: data.section,
        stream: data.stream,
      });
    }

    return { user: newUser, requiresApproval: !isTrusted };
  }, { action: "registerTeacherEmailPassword", email: data.email });
}

// ─── 2. Teacher Google Sign-In Registration ────────────────────────────

export async function registerTeacherGoogle(data: {
  subject: string;
  grade: string;
  section: string;
  stream?: string;
  board?: string;
}): Promise<{ user: User; requiresApproval: boolean }> {
  return safeAsync(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      throw new AppError(ErrorCode.AUTH_UNAUTHORIZED, null, {
        reason: "No active Google session found. Please sign in with Google first.",
      });
    }

    const cleanEmail = currentUser.email.toLowerCase().trim();
    const isTrusted = isTrustedTeacherDomain(cleanEmail);

    // Check if user document already exists in Firestore
    const existingDoc = await getDocument<User>(COLLECTIONS.USERS, currentUser.uid);
    if (existingDoc) {
      // If user profile already exists, return current status
      const needsApproval = existingDoc.status === "pending" || existingDoc.approvalStatus === "pending";
      return { user: existingDoc, requiresApproval: needsApproval };
    }

    const loginId = generateLoginId("teacher");
    const now = Timestamp.now();

    const status = isTrusted ? "active" : "pending";
    const approvalStatus = isTrusted ? "approved" : "pending";

    const newUser: User = {
      uid: currentUser.uid,
      loginId,
      name: currentUser.displayName || cleanEmail.split("@")[0],
      email: cleanEmail,
      role: "teacher",
      status,
      approvalStatus,
      emailVerified: true,
      accountType: isTrusted ? "trusted" : "exception",
      schoolName: "Cambridge Court Group Of Schools",
      avatarUrl: currentUser.photoURL || "",
      subject: data.subject.trim(),
      grade: data.grade,
      section: data.section,
      stream: data.stream || "",
      board: data.board || "CBSE",
      classIds: isTrusted ? [`class-${data.grade}`] : [],
      subjectIds: isTrusted ? [data.subject] : [],
      assignedSections: isTrusted ? [data.section] : [],
      requestedSubject: data.subject.trim(),
      requestedGrade: data.grade,
      requestedSection: data.section,
      requestedStream: data.stream || "",
      createdAt: now,
      updatedAt: now,
      createdBy: isTrusted ? "self_google_trusted" : "self_google_untrusted",
      googleUid: currentUser.uid,
    };

    if (isTrusted) {
      newUser.approvedAt = now;
      newUser.approvedBy = "auto_google_trusted";
    }

    await setDocument(COLLECTIONS.USERS, currentUser.uid, newUser);

    await setDocument(COLLECTIONS.LOGIN_IDS, loginId, {
      uid: currentUser.uid,
      email: cleanEmail,
      role: "teacher",
      createdAt: now,
    });

    if (!isTrusted) {
      await notifySuperAdminsForTeacherApproval({
        uid: currentUser.uid,
        name: newUser.name,
        email: cleanEmail,
        subject: data.subject,
        grade: data.grade,
        section: data.section,
        stream: data.stream,
      });
    }

    return { user: newUser, requiresApproval: !isTrusted };
  }, { action: "registerTeacherGoogle" });
}

// ─── 3. Super Admin Teacher Approval & Rejection Controls ─────────────

export async function approveTeacherRegistration(teacherUid: string, adminUid: string): Promise<void> {
  return safeAsync(async () => {
    const teacherDoc = await getDocument<User>(COLLECTIONS.USERS, teacherUid);
    if (!teacherDoc) {
      throw new Error("Teacher profile not found.");
    }

    const now = Timestamp.now();
    const approvedGrade = teacherDoc.requestedGrade || teacherDoc.grade || "6";
    const approvedSection = teacherDoc.requestedSection || teacherDoc.section || "A";
    const approvedSubject = teacherDoc.requestedSubject || teacherDoc.subject || "General";

    await setDocument(COLLECTIONS.USERS, teacherUid, {
      status: "active",
      approvalStatus: "approved",
      approvedBy: adminUid,
      approvedAt: now,
      updatedAt: now,
      // Assign approved academic permissions
      classIds: [`class-${approvedGrade}`],
      assignedSections: [approvedSection],
      subjectIds: [approvedSubject],
      subject: approvedSubject,
      grade: approvedGrade,
      section: approvedSection,
    });
  }, { action: "approveTeacherRegistration", teacherUid });
}

export async function rejectTeacherRegistration(teacherUid: string, adminUid: string): Promise<void> {
  return safeAsync(async () => {
    const now = Timestamp.now();
    await setDocument(COLLECTIONS.USERS, teacherUid, {
      status: "rejected",
      approvalStatus: "rejected",
      rejectedBy: adminUid,
      rejectedAt: now,
      updatedAt: now,
    });
  }, { action: "rejectTeacherRegistration", teacherUid });
}

export async function updateTeacherAcademicAssignment(
  teacherUid: string,
  data: {
    subjectIds: string[];
    classIds: string[];
    assignedSections: string[];
    board?: string;
    stream?: string;
    subject?: string;
  }
): Promise<void> {
  return safeAsync(async () => {
    const now = Timestamp.now();
    await setDocument(COLLECTIONS.USERS, teacherUid, {
      subjectIds: data.subjectIds || [],
      classIds: data.classIds || [],
      assignedSections: data.assignedSections || [],
      board: data.board || "CBSE",
      stream: data.stream || "",
      subject: data.subject || (data.subjectIds && data.subjectIds[0]) || "",
      updatedAt: now,
    });
  }, { action: "updateTeacherAcademicAssignment", teacherUid });
}

export async function generateTeacherRegistrationLink(adminUid: string): Promise<{ token: string; url: string }> {
  const token = `TRG_${Date.now()}_${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://zeeprep.web.app";
  const url = `${baseUrl}/register/teacher?token=${token}`;

  await setDocument(COLLECTIONS.INVITATIONS, token, {
    token,
    role: "teacher",
    createdBy: adminUid,
    status: "pending",
    createdAt: Timestamp.now(),
  });

  return { token, url };
}
